<?php

namespace App\Tests\Service;

use App\DTO\Request\QuoteRequestDTO;
use App\Provider\ProviderAJson;
use App\Provider\ProviderBXml;
use App\Service\DiscountService;
use App\Service\QuoteService;
use App\Validator\QuoteRequestValidator;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;

class QuoteServiceTest extends TestCase
{
    private const JSON_OK = '{"price": "317 EUR"}';
    private const XML_OK = '<RespuestaCotizacion><Precio>270</Precio><Moneda>EUR</Moneda></RespuestaCotizacion>';

    private function getQuotes(callable $responseFactory, bool $campaignActive = false): array
    {
        $client = new MockHttpClient($responseFactory);
        $logger = new NullLogger();

        $service = new QuoteService(
            [
                new ProviderAJson($client, $logger, 'http://providers.test'),
                new ProviderBXml($client, $logger, 'http://providers.test'),
            ],
            new QuoteRequestValidator(),
            new DiscountService($campaignActive),
            $logger,
        );

        return $service->getQuotes(new QuoteRequestDTO('1990-01-01', 'suv', 'privado'));
    }

    public function testAllRequestsStartBeforeAnyResponseIsRead(): void
    {
        $events = [];
        $body = function (string $name, string $content) use (&$events): \Generator {
            $events[] = "read $name";
            yield $content;
        };

        $result = $this->getQuotes(function (string $method, string $url) use (&$events, $body) {
            $isA = str_contains($url, 'provider-a');
            $name = $isA ? 'a' : 'b';
            $events[] = "start $name";

            return new MockResponse($body($name, $isA ? self::JSON_OK : self::XML_OK));
        });

        $this->assertSame(['start a', 'start b'], array_slice($events, 0, 2));
        $this->assertCount(4, $events);
        $this->assertCount(2, $result['quotes']);
    }

    public function testQuotesAreSortedAndDiscounted(): void
    {
        $result = $this->getQuotes(
            fn (string $method, string $url) => new MockResponse(str_contains($url, 'provider-a') ? self::JSON_OK : self::XML_OK),
            campaignActive: true,
        );

        $this->assertSame(['provider-b', 'provider-a'], array_column($result['quotes'], 'provider'));
        $this->assertSame([true, false], array_column($result['quotes'], 'is_cheapest'));
        $this->assertSame([256.5, 301.15], array_column($result['quotes'], 'discounted_price'));
        $this->assertSame([], $result['errors']);
    }

    public function testHttpErrorAndTimeoutAreReportedPerProvider(): void
    {
        $result = $this->getQuotes(
            fn (string $method, string $url) => str_contains($url, 'provider-a')
                ? new MockResponse('', ['http_code' => 500])
                : new MockResponse('', ['error' => 'Operation timed out']),
        );

        $this->assertSame([], $result['quotes']);
        $this->assertSame([
            ['provider' => 'provider-a', 'error' => 'HTTP 500'],
            ['provider' => 'provider-b', 'error' => 'Request timeout: provider took longer than 10 seconds'],
        ], $result['errors']);
    }
}
