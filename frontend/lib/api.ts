import axios from "axios";

const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const goBase = process.env.NEXT_PUBLIC_GO_SERVICE_URL ?? "http://localhost:8080";

export const apiClient = axios.create({
  baseURL: apiBase
});

export const goClient = axios.create({
  baseURL: goBase
});

export const setAuthToken = (token: string | null) => {
  if (token) {
    apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common.Authorization;
  }
};
