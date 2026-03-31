import axios from "axios";

const SESSION_KEY = "cloudshield_session";

const apiClient = axios.create({
  baseURL: "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json"
  }
});

apiClient.interceptors.request.use((config) => {
  const stored = window.localStorage.getItem(SESSION_KEY);

  if (!stored) {
    return config;
  }

  const session = JSON.parse(stored);

  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }

  return config;
});

export { SESSION_KEY };
export default apiClient;
