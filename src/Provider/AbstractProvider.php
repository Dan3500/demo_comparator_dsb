<?php

namespace App\Provider;

use Symfony\Contracts\HttpClient\Exception\TransportExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use Symfony\Contracts\HttpClient\ResponseInterface;

/**
 * AbstractProvider provides common functionality for all providers: starting the HTTP request and checking the response.
 * Each provider implementation must define how to build the request and parse the response.
 */
abstract class AbstractProvider implements ProviderInterface
{
    protected const TIMEOUT = 10.0;

    public function __construct(
        protected readonly HttpClientInterface $httpClient,
    ) {
    }

    abstract public function getName(): string;
    abstract protected function getUrl(): string;
    abstract protected function buildRequestOptions(int $driverAge, string $carType, string $carUse): array;
    abstract protected function parseResponse(ResponseInterface $response): float;

    public function requestQuote(int $driverAge, string $carType, string $carUse): ResponseInterface
    {
        // "timeout" only limits inactivity; "max_duration" limits the whole request
        $options = array_merge(
            ['timeout' => self::TIMEOUT, 'max_duration' => self::TIMEOUT],
            $this->buildRequestOptions($driverAge, $carType, $carUse)
        );

        return $this->httpClient->request('POST', $this->getUrl(), $options);
    }

    public function readQuote(ResponseInterface $response): float
    {
        try {
            $statusCode = $response->getStatusCode();
        } catch (TransportExceptionInterface $e) {
            throw new \RuntimeException('Request timeout: provider took longer than ' . self::TIMEOUT . ' seconds', previous: $e);
        }

        if ($statusCode !== 200) {
            throw new \RuntimeException("HTTP {$statusCode}");
        }

        return $this->parseResponse($response);
    }
}
