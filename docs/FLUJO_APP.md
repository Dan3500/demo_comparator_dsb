# Esquema y Flujo de Funcionamiento de la App

## 1. Backend (Symfony)

```
[Cliente (frontend)]
      │
      ▼
POST /api/v1/calculate
      │
      ▼
[ApiController::calculate_quotes()]
      │
      ▼
[QuoteService::fetchQuotes()]
      │
      ▼
[QuoteRequestValidator]
  - Valida campos requeridos
  - Valida edad, tipo y uso de coche
  - Devuelve DTO normalizado
      │
      ▼
[QuoteService::getQuotes()]
  - Calcula edad
  - Llama a todos los providers (ProviderAJson, ProviderBXml) en paralelo
      │
      ▼
[ProviderAJson/ProviderBXml]
  - Construyen request según formato (JSON/XML)
  - Mapean tipo/uso a formato del provider
  - Llaman a endpoint simulado (con delays y errores aleatorios)
  - Devuelven precio o error
      │
      ▼
[QuoteService]
  - Recoge respuestas y errores
  - Marca la oferta más barata
  - Aplica descuento si hay campaña (DiscountService)
      │
      ▼
[ApiController]
  - Devuelve JSON con cotizaciones, errores, info de campaña
      │
      ▼
[Cliente]
  - Muestra resultados y errores
```

## 2. Frontend (Vue)

```
[Usuario]
   │
   ▼
[QuoteForm.vue]
  - Valida datos
  - Envía POST a /api/v1/calculate
   │
   ▼
[quoteService.js]
  - Llama a la API usando Axios
   │
   ▼
[quoteStore.js (Pinia)]
  - Guarda resultados, errores, estado de campaña
  - Persiste en sessionStorage
   │
   ▼
[QuoteTable.vue]
  - Muestra cotizaciones ordenadas
  - Destaca la más barata
  - Muestra errores si los hay
   │
   ▼
[App.vue]
  - Muestra banner de campaña si aplica
```

---

## Resumen de funcionamiento

1. El usuario rellena el formulario y envía los datos.
2. El frontend valida y envía la petición a la API.
3. El backend valida, consulta a los providers y aplica la lógica de negocio.
4. Se recogen y procesan los resultados (precios, errores, descuentos).
5. El frontend muestra los resultados y destaca la mejor oferta.
6. Todo el flujo es desacoplado, extensible y preparado para producción.
