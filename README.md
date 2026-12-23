# HireLens

Resume analyzer and job matcher built with Next.js and Gemini.

## Run it
1. `npm install`
2. Copy `.env.example` to `.env.local` and add a Gemini API key from Google AI Studio.
3. `npm run dev`, then open http://localhost:3000

## How scoring works
Gemini marks each job requirement as met, partial or missing. The server calculates the score
(met = 1, partial = 0.5, must-haves count double).
