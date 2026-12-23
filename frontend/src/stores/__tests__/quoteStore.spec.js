import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useQuoteStore } from '@/stores/quoteStore'
import { quoteService } from '@/services/quoteService'

// Sustituimos la llamada HTTP real: el store se prueba sin backend
vi.mock('@/services/quoteService', () => ({
  quoteService: { calculate: vi.fn() }
}))

const apiResponse = {
  campaign_active: true,
  discount_percentage: 5,
  quotes: [
    { provider: 'provider-b', price: 470, discounted_price: 446.5, is_cheapest: false },
    { provider: 'provider-a', price: 317, discounted_price: 301.15, is_cheapest: true }
  ],
  errors: []
}

describe('quoteStore', () => {
  let store

  beforeEach(() => {
    setActivePinia(createPinia())
    sessionStorage.clear()
    vi.mocked(quoteService.calculate).mockReset()
    store = useQuoteStore()
    store.form = { driverBirthday: '1995-05-10', carType: 'suv', carUse: 'privado' }
  })

  it('envía el formulario a la API con los nombres de campo del backend', async () => {
    quoteService.calculate.mockResolvedValue(apiResponse)
    await store.fetchQuotes()

    expect(quoteService.calculate).toHaveBeenCalledWith({
      driver_birthday: '1995-05-10',
      car_type: 'suv',
      car_use: 'privado'
    })
  })

  it('guarda la respuesta y termina la carga', async () => {
    quoteService.calculate.mockResolvedValue(apiResponse)
    const ok = await store.fetchQuotes()

    expect(ok).toBe(true)
    expect(store.loading).toBe(false)
    expect(store.quotes).toHaveLength(2)
    expect(store.campaignActive).toBe(true)
    expect(store.discountPercentage).toBe(5)
    expect(store.hasQuotes).toBe(true)
  })

  it('ordena por precio con descuento y cambia de sentido', async () => {
    quoteService.calculate.mockResolvedValue(apiResponse)
    await store.fetchQuotes()

    expect(store.sortedQuotes.map(q => q.provider)).toEqual(['provider-a', 'provider-b'])
    store.toggleSortOrder()
    expect(store.sortOrder).toBe('desc')
    expect(store.sortedQuotes.map(q => q.provider)).toEqual(['provider-b', 'provider-a'])
  })

  it('si la API falla muestra su mensaje (o uno genérico)', async () => {
    quoteService.calculate.mockRejectedValue({ response: { data: { message: 'Missing required fields' } } })
    expect(await store.fetchQuotes()).toBe(false)
    expect(store.errorMessage).toBe('Missing required fields')
    expect(store.loading).toBe(false)

    quoteService.calculate.mockRejectedValue(new Error('Network Error'))
    await store.fetchQuotes()
    expect(store.errorMessage).toBe('Error al obtener cotizaciones')
  })

  it('sin cotizaciones pero con errores de proveedor → "no hay ofertas"', async () => {
    quoteService.calculate.mockResolvedValue({
      ...apiResponse,
      quotes: [],
      errors: [{ provider: 'provider-a', error: 'timeout' }]
    })
    await store.fetchQuotes()

    expect(store.hasQuotes).toBe(false)
    expect(store.noOffersAvailable).toBe(true)
  })

  it('guarda en sessionStorage y lo recupera tras recargar la página', async () => {
    quoteService.calculate.mockResolvedValue(apiResponse)
    await store.fetchQuotes()

    setActivePinia(createPinia()) // simula una recarga: store nuevo y vacío
    const fresh = useQuoteStore()
    expect(fresh.hasQuotes).toBe(false)

    fresh.restoreFromSession()
    expect(fresh.form.carType).toBe('suv')
    expect(fresh.quotes).toHaveLength(2)
    expect(fresh.campaignActive).toBe(true)
  })

  it('clearResults vacía resultados y errores', async () => {
    quoteService.calculate.mockResolvedValue(apiResponse)
    await store.fetchQuotes()
    store.clearResults()

    expect(store.quotes).toEqual([])
    expect(store.errors).toEqual([])
    expect(store.errorMessage).toBe('')
  })
})
