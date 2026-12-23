import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import QuoteTable from '@/components/QuoteTable.vue'

// Datos con la misma forma que devuelve POST /api/v1/calculate
const quotes = [
  { provider: 'provider-a', price: 317, discounted_price: 301.15, is_cheapest: true },
  { provider: 'provider-b', price: 470, discounted_price: 446.5, is_cheapest: false }
]

// Intl usa un espacio duro antes de "€"; lo normalizamos para comparar
const text = (el) => el.text().replace(/\s/g, ' ')

describe('QuoteTable', () => {
  it('pinta una fila por cotización', () => {
    const wrapper = mount(QuoteTable, { props: { quotes } })

    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('provider-a')
    expect(rows[1].text()).toContain('provider-b')
  })

  it('marca solo la más barata con la clase y la etiqueta', () => {
    const wrapper = mount(QuoteTable, { props: { quotes } })
    const [cheap, other] = wrapper.findAll('tbody tr')

    expect(cheap.classes()).toContain('cheapest')
    expect(cheap.find('.cheapest-badge').exists()).toBe(true)
    expect(other.classes()).not.toContain('cheapest')
    expect(other.find('.cheapest-badge').exists()).toBe(false)
  })

  it('sin campaña no muestra la columna de descuento ni tacha el precio', () => {
    const wrapper = mount(QuoteTable, { props: { quotes, campaignActive: false } })

    expect(wrapper.findAll('th')).toHaveLength(3)
    expect(wrapper.find('.discounted-price').exists()).toBe(false)
    expect(wrapper.find('.strikethrough').exists()).toBe(false)
  })

  it('con campaña muestra el precio con descuento y tacha el original', () => {
    const wrapper = mount(QuoteTable, { props: { quotes, campaignActive: true } })

    expect(wrapper.findAll('th')).toHaveLength(4)
    expect(wrapper.findAll('.strikethrough')).toHaveLength(2)
    expect(text(wrapper.find('.discounted-price'))).toBe('301,15 €')
  })

  it('formatea los precios en euros con formato español', () => {
    const wrapper = mount(QuoteTable, { props: { quotes } })
    const priceCell = wrapper.findAll('tbody tr')[1].findAll('td')[1]

    expect(text(priceCell)).toBe('470,00 €')
  })

  it('el botón refleja el orden y emite toggleSort al pulsarlo', async () => {
    const wrapper = mount(QuoteTable, { props: { quotes, sortOrder: 'desc' } })
    const button = wrapper.find('.sort-btn')

    expect(button.text()).toContain('Mayor a menor')
    await button.trigger('click')
    expect(wrapper.emitted('toggleSort')).toHaveLength(1)
  })
})
