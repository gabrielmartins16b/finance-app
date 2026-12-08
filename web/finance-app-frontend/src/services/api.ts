
const API_BASE_URL = import.meta.env.VITE_API_URL;

type ApiOptions = RequestInit & {
  token?: string;
};

export async function apiRequest<T>(
  endpoint: string,
  options: ApiOptions = {},
): Promise<T> {
  const { token, headers, ...requestOptions } = options;

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...requestOptions,
      headers: {
        "Content-Type": "application/json",
        ...headers,
        ...(token
          ? { Authorization: `Bearer ${token}` }
          : {}),
      },
    },
  );

  if (!response.ok) {
    const message = await response.text();

    throw new Error(
      `Erro ${response.status}: ${message}`,
    );
  }

  return response.json() as Promise<T>;
}
