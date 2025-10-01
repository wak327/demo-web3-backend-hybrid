package main

import (
    "context"
    "crypto/ecdsa"
    "encoding/hex"
    "encoding/json"
    "errors"
    "log"
    "math/big"
    "net/http"
    "os"
    "strings"
    "time"

    "github.com/ethereum/go-ethereum/common"
    "github.com/ethereum/go-ethereum/core/types"
    "github.com/ethereum/go-ethereum/crypto"
    "github.com/ethereum/go-ethereum/ethclient"
)

const (
    defaultListenAddr = ":8080"
    requestTimeout   = 15 * time.Second
)

type server struct {
    client      *ethclient.Client
    privateKey  *ecdsa.PrivateKey
    fromAddress *common.Address
    chainID     *big.Int
}

type balanceResponse struct {
    Address    string `json:"address"`
    BalanceWei string `json:"balanceWei"`
}

type sendTxRequest struct {
    To       string `json:"to"`
    ValueWei string `json:"valueWei"`
    GasLimit uint64 `json:"gasLimit,omitempty"`
    GasPrice string `json:"gasPriceWei,omitempty"`
    Data     string `json:"dataHex,omitempty"`
}

type sendTxResponse struct {
    TxHash string `json:"txHash"`
}

type latestBlockResponse struct {
    Number string `json:"number"`
    Hash   string `json:"hash"`
}

func main() {
    rpcURL := getEnv("INFURA_URL")
    if rpcURL == "" {
        log.Fatal("INFURA_URL must be set")
    }

    client, err := ethclient.Dial(rpcURL)
    if err != nil {
        log.Fatalf("failed to connect to rpc: %v", err)
    }

    s := &server{client: client}

    if pk := getPrivateKey(); pk != nil {
        s.privateKey = pk
        from := crypto.PubkeyToAddress(pk.PublicKey)
        s.fromAddress = &from

        chainID, err := client.NetworkID(context.Background())
        if err != nil {
            log.Fatalf("failed to fetch chain id: %v", err)
        }
        s.chainID = chainID
    }

    mux := http.NewServeMux()
    mux.HandleFunc("/eth/balance", s.getBalanceHandler)
    mux.HandleFunc("/eth/sendtx", s.sendTxHandler)
    mux.HandleFunc("/block/latest", s.latestBlockHandler)

    addr := getEnv("LISTEN_ADDR")
    if addr == "" {
        addr = defaultListenAddr
    }

    log.Printf("Go service listening on %s", addr)
    if err := http.ListenAndServe(addr, withJSONHeaders(mux)); err != nil {
        log.Fatalf("server error: %v", err)
    }
}

func (s *server) getBalanceHandler(w http.ResponseWriter, r *http.Request) {
    if r.Method != http.MethodGet {
        writeError(w, http.StatusMethodNotAllowed, "method not allowed")
        return
    }

    address := r.URL.Query().Get("address")
    if !common.IsHexAddress(address) {
        writeError(w, http.StatusBadRequest, "invalid address")
        return
    }

    ctx, cancel := context.WithTimeout(r.Context(), requestTimeout)
    defer cancel()

    balance, err := s.client.BalanceAt(ctx, common.HexToAddress(address), nil)
    if err != nil {
        writeError(w, http.StatusInternalServerError, err.Error())
        return
    }

    writeJSON(w, balanceResponse{Address: common.HexToAddress(address).Hex(), BalanceWei: balance.String()})
}

func (s *server) sendTxHandler(w http.ResponseWriter, r *http.Request) {
    if r.Method != http.MethodPost {
        writeError(w, http.StatusMethodNotAllowed, "method not allowed")
        return
    }

    if s.privateKey == nil || s.chainID == nil {
        writeError(w, http.StatusFailedDependency, "private key not configured")
        return
    }

    var payload sendTxRequest
    if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
        writeError(w, http.StatusBadRequest, "invalid json")
        return
    }

    if !common.IsHexAddress(payload.To) {
        writeError(w, http.StatusBadRequest, "invalid to address")
        return
    }

    value, ok := new(big.Int).SetString(payload.ValueWei, 10)
    if !ok {
        writeError(w, http.StatusBadRequest, "valueWei must be a base10 numeric string")
        return
    }

    ctx, cancel := context.WithTimeout(r.Context(), requestTimeout)
    defer cancel()

    nonce, err := s.client.PendingNonceAt(ctx, *s.fromAddress)
    if err != nil {
        writeError(w, http.StatusInternalServerError, err.Error())
        return
    }

    gasPrice := new(big.Int)
    if payload.GasPrice != "" {
        if _, ok := gasPrice.SetString(payload.GasPrice, 10); !ok {
            writeError(w, http.StatusBadRequest, "gasPriceWei must be numeric")
            return
        }
    } else {
        gasPrice, err = s.client.SuggestGasPrice(ctx)
        if err != nil {
            writeError(w, http.StatusInternalServerError, err.Error())
            return
        }
    }

    gasLimit := payload.GasLimit
    if gasLimit == 0 {
        gasLimit = 21000
    }

    var data []byte
    if payload.Data != "" {
        data, err = decodeHex(payload.Data)
        if err != nil {
            writeError(w, http.StatusBadRequest, err.Error())
            return
        }
    }

    tx := types.NewTransaction(nonce, common.HexToAddress(payload.To), value, gasLimit, gasPrice, data)

    signedTx, err := types.SignTx(tx, types.LatestSignerForChainID(s.chainID), s.privateKey)
    if err != nil {
        writeError(w, http.StatusInternalServerError, err.Error())
        return
    }

    if err := s.client.SendTransaction(ctx, signedTx); err != nil {
        writeError(w, http.StatusInternalServerError, err.Error())
        return
    }

    writeJSON(w, sendTxResponse{TxHash: signedTx.Hash().Hex()})
}

func (s *server) latestBlockHandler(w http.ResponseWriter, r *http.Request) {
    if r.Method != http.MethodGet {
        writeError(w, http.StatusMethodNotAllowed, "method not allowed")
        return
    }

    ctx, cancel := context.WithTimeout(r.Context(), requestTimeout)
    defer cancel()

    block, err := s.client.BlockByNumber(ctx, nil)
    if err != nil {
        writeError(w, http.StatusInternalServerError, err.Error())
        return
    }

    resp := latestBlockResponse{
        Number: block.Number().String(),
        Hash:   block.Hash().Hex(),
    }

    writeJSON(w, resp)
}

func decodeHex(input string) ([]byte, error) {
    trimmed := strings.TrimPrefix(input, "0x")
    if len(trimmed)%2 != 0 {
        trimmed = "0" + trimmed
    }
    return hex.DecodeString(trimmed)
}

func writeJSON(w http.ResponseWriter, payload any) {
    w.Header().Set("Content-Type", "application/json")
    if err := json.NewEncoder(w).Encode(payload); err != nil {
        http.Error(w, err.Error(), http.StatusInternalServerError)
    }
}

func writeError(w http.ResponseWriter, status int, message string) {
    w.Header().Set("Content-Type", "application/json")
    w.WriteHeader(status)
    _ = json.NewEncoder(w).Encode(map[string]any{"error": message})
}

func withJSONHeaders(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        w.Header().Set("Access-Control-Allow-Origin", "*")
        w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

        if r.Method == http.MethodOptions {
            w.WriteHeader(http.StatusNoContent)
            return
        }

        next.ServeHTTP(w, r)
    })
}

func getEnv(key string) string {
    return strings.TrimSpace(os.Getenv(key))
}

func getPrivateKey() *ecdsa.PrivateKey {
    if pkHex := getEnv("PRIVATE_KEY"); pkHex != "" {
        pk, err := crypto.HexToECDSA(strings.TrimPrefix(pkHex, "0x"))
        if err != nil {
            log.Fatalf("invalid PRIVATE_KEY: %v", err)
        }
        return pk
    }

    path := getEnv("GO_ETH_PRIVATE_KEY_PATH")
    if path == "" {
        return nil
    }

    bytes, err := os.ReadFile(path)
    if errors.Is(err, os.ErrNotExist) {
        return nil
    }
    if err != nil {
        log.Fatalf("failed to read private key file: %v", err)
    }

    pkHex := strings.TrimSpace(string(bytes))
    pk, err := crypto.HexToECDSA(strings.TrimPrefix(pkHex, "0x"))
    if err != nil {
            log.Fatalf("invalid private key file: %v", err)
    }
    return pk
}
