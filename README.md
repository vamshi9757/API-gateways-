# API-gateways-

API Gateways

An API gateway is a server that sits between clients (web apps, mobile apps, other services) and your backend services. Instead of clients calling each backend directly, every request goes through the gateway, which acts as a single entry point.

What it does
Routing: Sends each request to the right backend service, e.g. /students goes to the Student service and /fees goes to the Fee service.
Authentication and authorization: Checks API keys, JWT tokens, or OAuth before a request reaches your backend.
Rate limiting and throttling: Stops any one client from overloading your system.
Request/response transformation: Changes formats, headers, or payloads between client and backend.
Caching: Stores frequent responses to cut latency and backend load.
Monitoring and logging: Tracks traffic, errors, and latency in one place.
Load balancing: Spreads traffic across multiple instances of a service.
SSL termination: Handles HTTPS so backends don’t have to.
Why use one
Clients only need to know one URL.
Security and cross-cutting concerns live in one place instead of being repeated in every service.
You can change or split backend services without breaking clients.
It’s essential in microservice architectures, where many small services would otherwise be exposed directly.
Basic flow
Client → API Gateway → (auth, rate limit, route) → Backend service → Database
                ↑                                        |
                └────────────── response ────────────────┘
Popular options
Type	Examples
Cloud-managed	AWS API Gateway, Azure API Management, Google Cloud API Gateway
Open source / self-hosted	Kong, NGINX, Traefik, Tyk, KrakenD
Things to watch out for
It can become a single point of failure, so run it redundantly.
It adds a small amount of latency.
Putting too much business logic in it makes it hard to maintain. Keep it for routing and cross-cutting concerns.
Related: API Gateway vs. similar tools
Reverse proxy: Forwards traffic only. A gateway adds API-specific features like auth, throttling, and transformations.
Load balancer: Distributes traffic. A gateway also understands and manages the API itself.
Service mesh: Manages service-to-service traffic inside the cluster, while a gateway handles outside-to-inside traffic.

I can go deeper on any part, such as how AWS API Gateway works (REST vs HTTP APIs, Lambda integration, stages), a hands-on example, or a comparison of the tools above.
