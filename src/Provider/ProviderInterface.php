<?php

namespace App\Provider;

use Symfony\Contracts\HttpClient\ResponseInterface;

/**
 * Interface for insurance quote providers.
 * Implement this interface to add new providers (OCP).
 *
 * Requesting and reading are separate steps so that all providers can be
 * called in parallel: start every request first, then read the responses.
 */
interface ProviderInterface
{
    /**
     * Get the provider name identifier.
     */
    public function getName(): string;

    /**
     * Start the quote request without waiting for the response.
     */
    public function requestQuote(int $driverAge, string $carType, string $carUse): ResponseInterface;

    /**
     * Wait for the response and return the price, or throw an exception on failure.
     */
    public function readQuote(ResponseInterface $response): float;
}
