

import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve } from "@hono/node-server";

import { paymentMiddleware, x402ResourceServer } from "@x402/hono";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { bazaarResourceServerExtension, declareDiscoveryExtension } from "@x402/extensions/bazaar";
const app = new Hono();

const PORT = Number(process.env.PORT || 4242);
const PUBLIC_URL = (
  process.env.PUBLIC_URL || `http://localhost:${PORT}`
).replace(/\/$/, "");

const NETWORK = "eip155:8453";
const PAY_TO = "0xde15aB939841d0a52cb0747d8058129193541E2c";

const facilitator = new HTTPFacilitatorClient({
  url: "https://facilitator.payai.network"
});

const resourceServer = new x402ResourceServer(facilitator)
  .register(NETWORK, new ExactEvmScheme())
  .registerExtension(bazaarResourceServerExtension);
app.use(
  "*",
  cors({
    origin: "*",
    allowHeaders: [
      "Content-Type",
      "PAYMENT-SIGNATURE"
    ],
    exposeHeaders: [
      "PAYMENT-REQUIRED",
      "PAYMENT-RESPONSE"
    ]
  })
);

app.get("/", (c) => {
  return c.json({
    name: "Fritz Text Utility API",
    status: "online",
    network: "Base mainnet",
    networkId: NETWORK,
    currency: "USDC",
    price: "$0.005 per request",
    endpoint: "/paid",
    paymentProtocol: "x402 v2"
  });
});

app.get("/openapi.json", (c) => {
  return c.json({
    openapi: "3.0.3",
    info: {
      title: "Fritz Text Utility API",
      version: "1.0.0",
      description: "Text processing API using x402 payments on Base mainnet."
    },
    servers: [{ url: PUBLIC_URL }],
    paths: {
      "/paid": {
        post: {
          summary: "Process text",
"x-payment-info": {
  scheme: "exact",
  network: NETWORK,
  amount: "5000",
  asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  payTo: PAY_TO,
  maxTimeoutSeconds: 120,
  extra: {
    name: "USD Coin",
    version: "2"
  }
},
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    text: { type: "string" },
                    operation: {
                      type: "string",
                      enum: [
                        "uppercase",
                        "lowercase",
                        "reverse",
                        "word_count"
                      ]
                    }
                  },
                  required: ["text"]
                }
              }
            }
          },
          responses: {
            "200": { description: "Processed text" },
            "402": { description: "Payment required" }
          }
        }
      }
    }
  });
});

function processText(text, operation) {
  switch (operation) {
    case "uppercase":
      return text.toUpperCase();
    case "lowercase":
      return text.toLowerCase();
    case "reverse":
      return Array.from(text).reverse().join("");
    case "word_count":
      return text.trim()
        ? text.trim().split(/\s+/).length
        : 0;
    default:
      return text.toUpperCase();
  }
}

app.use(
  "/paid",
  paymentMiddleware(
    {
      "POST /paid": {
      
resource: `${PUBLIC_URL}/paid`, 
 accepts: [
          {
            scheme: "exact",
            price: "$0.005",
            network: NETWORK,
            payTo: PAY_TO,
            maxTimeoutSeconds: 120
          }
        ],
description: "Fritz Text Utility API - Paid text processing service",
mimeType: "application/json",
extensions: declareDiscoveryExtension({
  method: "POST",
  bodyType: "json",
  input: {
    text: "hello world",
    operation: "uppercase"
  },
  inputSchema: {
    properties: {
      text: { type: "string" },
      operation: {
        type: "string",
        enum: ["uppercase", "lowercase", "reverse", "word_count"]
      }
    },
    required: ["text"]
  },
  output: {
    example: {
      success: true,
      api: "Fritz Text Utility API",
      operation: "uppercase",
      result: "HELLO WORLD",
      network: "Base mainnet",
      paymentProtocol: "x402 v2"
    }
  }
})
    },
    },
    resourceServer
  )
);

app.post("/paid", async (c) => {
  let input;

  try {
    input = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request" }, 400);
  }

  const text = input.text;
  const operation = input.operation || "uppercase";

  if (typeof text !== "string" || text.length > 5000) {
    return c.json({
      error: "Text must be a string of at most 5000 characters"
    }, 400);
  }

  const allowed = [
    "uppercase",
    "lowercase",
    "reverse",
    "word_count"
  ];

  if (!allowed.includes(operation)) {
    return c.json({ error: "Unsupported operation" }, 400);
  }

  return c.json({
    success: true,
    api: "Fritz Text Utility API",
    operation,
    result: processText(text, operation),
    network: "Base mainnet",
    paymentProtocol: "x402 v2"
  });
});

serve({
  fetch: app.fetch,
  port: PORT,
  hostname: "0.0.0.0"
});

console.log(`Fritz Text Utility API running at ${PUBLIC_URL}`);


