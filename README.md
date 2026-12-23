# FileSure - Company Intelligence

A responsive company intelligence dashboard that transforms fictional MCA-style filings into an understandable overview of a company's financial history, key events, and data-quality signals.

## Features

- Company overview with key financial metrics.
- Revenue trend visualization, normalized to INR lakhs.
- Company timeline highlighting incorporation, share allotments, and director changes.
- Financial statements and filing history.
- Data-quality checks for unusual revenue movements, revised filings, duplicate filing IDs, and inconsistent loan filing chronology.
- JSON upload with structural validation and a 2 MB file-size limit.
- Reset option to restore the supplied sample dataset.
- Responsive desktop and mobile layouts.

## Technology

- React
- TypeScript
- Vite
- Recharts
- Lucide React
- CSS

## Run locally

Requirements: Node.js and npm.

    npm install
    npm run dev

## Production build

    npm run build

The production output is generated in the dist/ directory.

## Dataset

The included public/data/filings.json contains the fictional company filings supplied for this assessment.

Financial figures are normalized for comparison. Reported anomalies are flagged for verification rather than silently corrected.

## Disclaimer

This is an assessment demonstration using fictional company data. It is not a source of verified company information or financial advice.
