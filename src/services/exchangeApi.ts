import axios from 'axios'

export interface ExchangeRateData {
  baseCode: string
  penRate: number
  updatedAtUtc: string
}

interface OpenErApiResponse {
  result: string
  base_code: string
  time_last_update_utc: string
  rates: Record<string, number>
}

const exchangeClient = axios.create({
  baseURL: 'https://open.er-api.com/v6',
  timeout: 8000,
})

export async function fetchUsdToPenRate(): Promise<ExchangeRateData> {
  const { data } = await exchangeClient.get<OpenErApiResponse>('/latest/USD')

  if (data.result !== 'success' || typeof data.rates?.PEN !== 'number') {
    throw new Error('La API de tipo de cambio devolvió una respuesta inesperada.')
  }

  return {
    baseCode: data.base_code,
    penRate: data.rates.PEN,
    updatedAtUtc: data.time_last_update_utc,
  }
}