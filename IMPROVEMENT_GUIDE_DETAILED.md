# Improvement Guide: Detailed Explanations and Best Practices

This guide expands on each improvement area with more context, reasoning, and actionable advice.

---

## 1. Integration Testing (Business Flow)

**What is it?**
Integration testing means testing how different parts of your application work together, simulating real user actions and data. Instead of just testing a single function or class, you test the whole flow (e.g., a real HTTP request to your API endpoint).

**Why is it important?**
- Catches issues that unit tests miss (e.g., misconfigured services, missing dependencies, routing errors).
- Ensures your application works as a whole, not just in pieces.
- Gives you confidence that your main business logic is covered.

**How to do it:**
- Use Symfony's `WebTestCase` to create a test client.
- Write tests that send real HTTP requests to your endpoints.
- Check both successful and error responses.

**Example:**
```php
// tests/Controller/ApiControllerTest.php
public function testCalculateReturnsQuotes(): void
{
    $client = static::createClient();
    // Replace the HTTP client with a MockHttpClient here, so the test does not
    // depend on the simulated delays and random errors of the providers.
    $client->jsonRequest('POST', '/api/v1/calculate', [
        'driver_birthday' => '1990-01-01',
        'car_type' => 'suv',
        'car_use' => 'privado',
    ]);
    $this->assertResponseIsSuccessful();

    $data = json_decode($client->getResponse()->getContent(), true);
    $this->assertCount(2, $data['quotes']);
}
```

**Best practices:**
- Cover the main user flows (happy path and common errors).
- Use realistic data in your tests.
- Run integration tests in CI.

---

## 2. Remove/Isolate Legacy Code

**What is it?**
Legacy code is old code that is no longer part of the main business flow, or is being replaced by new logic. Keeping it mixed with new code causes confusion and technical debt.

**Why is it important?**
- Reduces maintenance cost and onboarding time for new developers.
- Makes the codebase easier to understand and evolve.
- Prevents accidental use of outdated logic.

**How to do it:**
- Move legacy code to a dedicated folder (e.g., `src/Legacy/`).
- Clearly comment on why it exists and when it will be removed.
- If possible, delete it entirely after migration.

**Example:**
```php
// src/Legacy/ProviderServiceLegacy.php
// TODO: Remove after migration (Q2 2026)
```

**Best practices:**
- Never keep two parallel business flows unless you have a clear migration plan.
- Document all legacy code with TODOs and removal dates.

---

## 3. Continuous Quality: CI & Static Analysis

**What is it?**
Continuous Integration (CI) is the practice of automatically running tests and code checks on every push or pull request. Static analysis tools (like PHPStan, Psalm, ESLint) analyze your code for errors and style issues without running it.

**Why is it important?**
- Catches bugs and style issues before they reach production.
- Enforces coding standards and best practices.
- Saves time by automating repetitive checks.

**How to do it:**
- Set up a CI workflow (e.g., GitHub Actions, GitLab CI).
- Add steps to install dependencies, run static analysis, and run tests.
- Make CI required for merging pull requests.

**Example:**
```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Install PHP
        uses: shivammathur/setup-php@v2
        with:
          php-version: '8.4'
      - run: composer install --no-interaction
      - run: vendor/bin/phpstan analyse src --level=max
      - run: vendor/bin/phpunit
```

**Best practices:**
- Use the strictest reasonable level for static analysis.
- Run CI on every branch and pull request.
- Fix issues as soon as they are detected.

---

## 4. Clean Architecture: Separate Domain/Infra/Mocks

**What is it?**
Clean architecture is about organizing your code by responsibility, not by technical type. The main layers are:
- **Domain:** Business logic, rules, and entities.
- **Infrastructure:** External systems (HTTP, DB, APIs).
- **Mocks:** Test doubles and simulation code.

**Why is it important?**
- Makes your codebase easier to extend and test.
- Each layer has a clear purpose and can be changed independently.
- Reduces coupling and increases maintainability.

**How to do it:**
- Move business logic to a `Domain/` folder.
- Place HTTP clients, DB access, etc., in `Infrastructure/`.
- Put mock providers in `Mocks/`.

**Example:**
```
src/
  Domain/
    QuoteCalculator.php
  Infrastructure/
    ProviderAHttpClient.php
  Mocks/
    ProviderAMock.php
```

**Best practices:**
- Only the application layer should coordinate between domain and infrastructure.
- Never mix mocks or test code with production logic.

---

## 5. Robustness by Design

**What is it?**
Robustness means your app can handle errors, timeouts, and unexpected situations gracefully, without crashing or returning confusing results.

**Why is it important?**
- Real-world systems fail: providers go down, networks are slow, users make mistakes.
- Good error handling improves user experience and reliability.

**How to do it:**
- Use try/catch blocks around external calls.
- Log errors and return clear, user-friendly messages.
- Write tests that simulate failures (timeouts, invalid data, etc.).

**Example:**
```php
try {
    $response = $client->request('POST', $url, $options);
    $status = $response->getStatusCode();
    if ($status !== 200) {
        throw new \RuntimeException("Provider error: $status");
    }
} catch (\Symfony\Contracts\HttpClient\Exception\TransportExceptionInterface $e) {
    // Log and handle timeout
}
```

**Test:**
```php
public function testProviderTimeoutHandled(): void
{
    // Simulate provider timeout and assert error is handled
}
```

**Best practices:**
- Always assume external systems can fail.
- Test edge cases and error scenarios, not just the happy path.

---

## 6. Leverage Modern Symfony Features

**What is it?**
Symfony 6.4+ offers features like request mapping, validation via attributes, and improved autowiring. These reduce boilerplate and make your code safer.

**Why is it important?**
- Less code to write and maintain.
- Fewer bugs due to automatic validation and mapping.
- Easier to onboard new developers.

**How to do it:**
- Define DTOs with validation attributes.
- Use attribute-based mapping in controllers (e.g., `#[MapRequestPayload]`).
- Let Symfony handle validation and conversion automatically.
- Inject tagged services with `#[AutowireIterator]` instead of declaring them in `services.yaml`.

**Example:**
```php
use Symfony\Component\Validator\Constraints as Assert;

class CalculateRequest
{
    #[Assert\NotBlank]
    public string $driver_birthday;

    #[Assert\Choice(['suv', 'turismo', 'compacto'])]
    public string $car_type;

    #[Assert\Choice(['privado', 'comercial'])]
    public string $car_use;
}

// In controller (Symfony 6.4+)
public function calculate(#[MapRequestPayload] CalculateRequest $data) { /* ... */ }
```

**Example (iterable injection via attributes):**
```php
use Symfony\Component\DependencyInjection\Attribute\AutoconfigureTag;
use Symfony\Component\DependencyInjection\Attribute\AutowireIterator;

// Every class implementing the interface gets the tag automatically
#[AutoconfigureTag('app.provider')]
interface ProviderInterface { /* ... */ }

class QuoteService
{
    public function __construct(
        #[AutowireIterator('app.provider')]
        private readonly iterable $providers,
    ) {
    }
}
```
This removes the `app.provider` tags and the `!tagged_iterator` argument from `config/services.yaml`. Scalars such as `$providerBaseUrl` can use `#[Autowire(param: 'provider_base_url')]`.

**Best practices:**
- Use attributes for all new request/response DTOs.
- Refactor old controllers to use these features over time.

---

## 7. API Documentation with OpenAPI

**What is it?**
OpenAPI (Swagger) is a standard for describing REST APIs. Tools like NelmioApiDocBundle generate interactive docs from your code.

**Why is it important?**
- Makes your API easy to understand and use for others (and for yourself in the future).
- Reduces support questions and onboarding time.
- Enables code generation for clients and tests.

**How to do it:**
- Install NelmioApiDocBundle (Symfony) or similar.
- Describe your controllers and DTOs with OpenAPI PHP attributes (`#[OA\...]`), replacing the long controller comments.
- Generate and publish the docs (e.g., at `/api/doc`).

**Example:**
```php
use App\DTO\Request\QuoteRequestDTO;
use App\DTO\Response\CalculateResponseDTO;
use Nelmio\ApiDocBundle\Attribute\Model;
use OpenApi\Attributes as OA;

#[Route('/v1/calculate', name: 'api_calculate', methods: ['POST'])]
#[OA\RequestBody(required: true, content: new Model(type: QuoteRequestDTO::class))]
#[OA\Response(response: 200, description: 'Quotes response', content: new Model(type: CalculateResponseDTO::class))]
#[OA\Response(response: 400, description: 'Validation error')]
```

**Best practices:**
- Keep docs up to date with code changes.
- Document all endpoints, request/response formats, and error cases.

---

## 8. Frontend: Quality and Testing

**What is it?**
Frontend quality means your UI is reliable, maintainable, and tested. This includes unit tests, E2E tests, and code style checks.

**Why is it important?**
- Prevents regressions and UI bugs.
- Makes it easier to refactor and add features.
- Ensures a consistent user experience.

**How to do it:**
- Add unit tests for components (Vitest, Jest).
- Add E2E tests for user flows (Cypress, Playwright).
- Use ESLint and Prettier for code style.
- Run these checks in CI.

**Example (Vitest):**
```js
// frontend/src/components/__tests__/QuoteForm.spec.js
import { mount } from '@vue/test-utils'
import QuoteForm from '../QuoteForm.vue'

test('shows error if form is empty', () => {
  const wrapper = mount(QuoteForm)
  wrapper.find('form').trigger('submit.prevent')
  expect(wrapper.text()).toContain('La fecha de nacimiento es obligatoria')
})
```
**Example (Cypress):**
```js
// cypress/e2e/quote.cy.js
it('submits the form and shows results', () => {
  cy.visit('/client/')
  cy.get('input[type=date]').type('1990-01-01')
  cy.get('select').select('suv')
  cy.get('input[type=radio][value=privado]').check()
  cy.get('form').submit()
  cy.contains('Cotizaciones disponibles')
})
```
**Example (ESLint):**
```json
// frontend/.eslintrc.json
{
  "extends": ["@vue/vue3-recommended", "prettier"]
}
```

**Best practices:**
- Test all main user flows (form validation, API errors, etc.).
- Enforce code style with pre-commit hooks or CI.
- Keep tests and code style configs up to date.

---

## 9. Provider Implementation Consistency

**What is it?**
The review mentions "an important inconsistency in the implementation of providers" without giving details. The most likely cause: `ProviderAJson` and `ProviderBXml` call `parent::__construct($httpClient, $logger)`, but `AbstractProvider` only accepts `$httpClient`.

**Why is it important?**
- PHP silently discards the extra argument, so the injected logger is never used.
- The contract between the parent and child classes is misleading, and a future change to the parent constructor could break the providers at runtime.

**How to do it:**
- Decide where logging belongs. `QuoteService` already logs every provider call, so the simplest fix is to remove `$logger` from the providers.
- Move the duplicated `$providerBaseUrl` handling to `AbstractProvider`.
- Add PHPStan (see section 3), which reports this kind of mismatch.

**Example:**
```php
abstract class AbstractProvider implements ProviderInterface
{
    protected readonly string $baseUrl;

    public function __construct(
        protected readonly HttpClientInterface $httpClient,
        #[Autowire(param: 'provider_base_url')] string $providerBaseUrl,
    ) {
        $this->baseUrl = rtrim($providerBaseUrl, '/');
    }
}
// ProviderAJson and ProviderBXml no longer need their own constructor
```

**Best practices:**
- Keep one constructor contract for all providers.
- Cover each provider with tests for its request format, response parsing and error cases.

---

## Status and Suggested Order (2026-12-23)

Tests go first, so that they protect the rest of the changes.

| Order | Area | Section | Status |
|---|---|---|---|
| 1 | Integration tests | 1 | Partial: `QuoteService` has 3 tests; the endpoint has none |
| 2 | Remove legacy code | 2 | Pending: `ProviderService` and its 15 tests |
| 3 | Provider consistency | 9 | Pending |
| 4 | Request mapping and iterable attributes | 6 | Pending |
| 5 | Separate layers and mocks | 4 | Pending: `ProviderController` (simulation) sits next to `ApiController` |
| 6 | CI and PHPStan | 3 | Pending: only ESLint is set up |
| 7 | OpenAPI | 7 | Pending |
| 8 | Frontend E2E and Prettier | 8 | Partial: 20 unit tests and ESLint are done |
| - | Robustness | 5 | Partial: 10 s limit, HTTP 500 and timeout tests are done; more edge cases pending |

---

## Summary Table

| Feedback Area         | What to Change                | Why/Best Practice                        |
|---------------------- |------------------------------|------------------------------------------|
| Testing               | Add integration/E2E tests     | Test real user flows                     |
| Legacy code           | Remove/isolate legacy paths   | Reduce confusion, improve maintainability|
| CI/Static Analysis    | Add CI, PHPStan, linters      | Catch bugs early, enforce style          |
| Architecture          | Separate domain/infra/mocks   | Clean, extensible codebase               |
| Robustness            | Handle errors/timeouts        | Fail gracefully, test edge cases         |
| Symfony features      | Use modern request mapping    | Less boilerplate, more power             |
| API docs              | Add OpenAPI/Swagger           | Self-documenting, easier for consumers   |
| Frontend quality      | Add tests, linting            | Reliable, maintainable UI                |
| Provider consistency  | Unify provider constructors   | No silently ignored dependencies         |

---

**Tip:**
Pick one area to improve at a time. Practice it in your project, then move to the next. Over time, these habits will make you a much stronger and more professional developer!
