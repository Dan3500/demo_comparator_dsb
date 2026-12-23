import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import QuoteForm from '@/components/QuoteForm.vue'
import { useQuoteStore } from '@/stores/quoteStore'

// Fecha "YYYY-MM-DD" de hace N años (los tests no caducan con el tiempo)
function yearsAgo(years, extraDays = 0) {
  const d = new Date()
  d.setFullYear(d.getFullYear() - years)
  d.setDate(d.getDate() + extraDays)
  return d.toISOString().split('T')[0]
}

describe('QuoteForm', () => {
  let pinia

  beforeEach(() => {
    pinia = createPinia()
    setActivePinia(pinia)
  })

  const mountForm = () => mount(QuoteForm, { global: { plugins: [pinia] } })

  async function fill(wrapper, { birthday = yearsAgo(30), carType = 'suv', carUse = 'privado' } = {}) {
    await wrapper.find('#driverBirthday').setValue(birthday)
    await wrapper.find('#carType').setValue(carType)
    await wrapper.find(`input[type="radio"][value="${carUse}"]`).setValue()
  }

  it('el botón está desactivado con el formulario vacío', () => {
    const wrapper = mountForm()

    expect(wrapper.find('.submit-btn').attributes('disabled')).toBeDefined()
  })

  it('al rellenarlo guarda los datos en el store y activa el botón', async () => {
    const wrapper = mountForm()
    await fill(wrapper)
    const store = useQuoteStore()

    expect(store.form).toEqual({ driverBirthday: yearsAgo(30), carType: 'suv', carUse: 'privado' })
    expect(wrapper.find('.submit-btn').attributes('disabled')).toBeUndefined()
  })

  it('con datos válidos emite submit y no muestra errores', async () => {
    const wrapper = mountForm()
    await fill(wrapper, { carUse: 'comercial' })
    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('submit')).toHaveLength(1)
    expect(wrapper.find('.field-error').exists()).toBe(false)
  })

  it('rechaza a un conductor menor de 18 años', async () => {
    const wrapper = mountForm()
    await fill(wrapper, { birthday: yearsAgo(17) })
    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.find('.field-error').text()).toBe('El conductor debe tener al menos 18 años')
  })

  it('rechaza una fecha de nacimiento futura', async () => {
    const wrapper = mountForm()
    await fill(wrapper, { birthday: yearsAgo(0, 10) })
    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.find('.field-error').text()).toBe('La fecha no puede ser futura')
  })

  it('limita el calendario a conductores de 18 a 100 años', () => {
    const input = mountForm().find('#driverBirthday')

    expect(input.attributes('max')).toBe(yearsAgo(18))
    expect(input.attributes('min')).toBe(yearsAgo(100))
  })

  it('mientras carga muestra "Calculando..." y no deja enviar', async () => {
    const wrapper = mountForm()
    await fill(wrapper)
    useQuoteStore().loading = true
    await wrapper.vm.$nextTick()

    const button = wrapper.find('.submit-btn')
    expect(button.text()).toBe('Calculando...')
    expect(button.attributes('disabled')).toBeDefined()
  })
})
