# Agent Design Document
## AI Data Analyst Agent — Backend Architecture

---

## 1. Overview

This document defines the design, architecture, and implementation plan for the AI Data Analyst Agent powering the cloud visualization platform. The agent uses Claude (claude-sonnet-4-20250514) via the Anthropic API, deployed on AWS Lambda, and exposed through API Gateway.

---

## 2. Agent Capabilities

The agent can perform the following tasks given a CSV dataset:

| Capability | Example Query | Output |
|---|---|---|
| Dataset summary | "Summarise this data" | Plain-English overview of shape, columns, ranges |
| Column analysis | "Tell me about the sales column" | Min, max, mean, nulls, distribution |
| Trend detection | "What trend do you see in revenue?" | Trend description with supporting values |
| Anomaly detection | "Are there any outliers?" | Flagged rows with explanation |
| Chart suggestion | "What chart should I use?" | Recommended chart type with reasoning |
| Comparison | "Which region performed best?" | Ranked comparison with values |
| Null/quality check | "How clean is this data?" | Null counts, type mismatches, duplicates |
| Filter assist | "Show rows where sales > 5000" | Filtered row indices returned |

---

## 3. Architecture

```
┌─────────────┐     HTTPS      ┌──────────────────┐
│  React App  │ ─────────────→ │   API Gateway    │
│  (S3/CF)    │ ←───────────── │   (REST API)     │
└─────────────┘                └────────┬─────────┘
                                        │ invoke
                                        ↓
                               ┌──────────────────┐
                               │  AWS Lambda       │
                               │  (Node.js 20)     │
                               │                  │
                               │  1. Parse request │
                               │  2. Build prompt  │
                               │  3. Call Claude   │
                               │  4. Return JSON   │
                               └────────┬─────────┘
                                        │
                         ┌──────────────┼──────────────┐
                         ↓              ↓              ↓
                  ┌────────────┐ ┌───────────┐ ┌───────────┐
                  │ Anthropic  │ │  AWS S3   │ │ DynamoDB  │
                  │ Claude API │ │ (CSV store│ │ (Chat     │
                  │            │ │  & cache) │ │  history) │
                  └────────────┘ └───────────┘ └───────────┘
```

---

## 4. AWS Services Used

| Service | Purpose |
|---|---|
| Lambda (Node.js 20) | Agent logic, prompt building, API calls |
| API Gateway | HTTP endpoints for frontend |
| S3 | Store uploaded CSVs, cache parsed summaries |
| DynamoDB | Persist chat history per session |
| Cognito | User authentication (optional phase 2) |
| CloudWatch | Lambda logs, error monitoring |
| SSM Parameter Store | Store Anthropic API key securely |

---

## 5. API Endpoints

### POST `/upload`
Upload and parse a CSV file.

**Request:**
```json
{
  "filename": "sales_data.csv",
  "fileBase64": "<base64 encoded CSV>"
}
```

**Response:**
```json
{
  "fileId": "uuid-1234",
  "rows": 500,
  "columns": ["date", "region", "sales", "units"],
  "colTypes": { "date": "str", "region": "str", "sales": "num", "units": "num" },
  "preview": [ ...first 5 rows... ],
  "summary": { "sales": { "min": 100, "max": 9800, "mean": 3240, "nulls": 2 } }
}
```

---

### POST `/agent/chat`
Send a question to the AI agent about the dataset.

**Request:**
```json
{
  "fileId": "uuid-1234",
  "sessionId": "session-abc",
  "question": "Which region had the highest average sales?",
  "history": [
    { "role": "user", "content": "Summarise this data" },
    { "role": "assistant", "content": "This dataset has 500 rows..." }
  ]
}
```

**Response:**
```json
{
  "answer": "The North region had the highest average sales at $5,420 per month...",
  "chartHint": {
    "type": "bar",
    "xCol": "region",
    "yCol": "sales",
    "title": "Average Sales by Region"
  },
  "highlightedRows": [12, 45, 67],
  "confidence": "high"
}
```

---

### GET `/agent/suggestions?fileId=uuid-1234`
Get AI-generated suggested questions for this dataset.

**Response:**
```json
{
  "suggestions": [
    "Which month had the highest revenue?",
    "Are there any sales outliers?",
    "What is the trend in units sold?",
    "Which region underperformed?"
  ]
}
```

---

## 6. Lambda Function — Core Agent Logic

### File: `agent/index.js`

```javascript
const Anthropic = require('@anthropic-ai/sdk');
const { getDataSummary } = require('./utils/csvParser');
const { getChatHistory, saveChatHistory } = require('./utils/dynamodb');

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

exports.handler = async (event) => {
  const { fileId, sessionId, question, history } = JSON.parse(event.body);

  // 1. Load dataset summary from S3
  const dataSummary = await getDataSummary(fileId);

  // 2. Build system prompt
  const systemPrompt = buildSystemPrompt(dataSummary);

  // 3. Build messages array with history
  const messages = [
    ...history,
    { role: 'user', content: question }
  ];

  // 4. Call Claude API
  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    system: systemPrompt,
    messages: messages
  });

  const rawAnswer = response.content[0].text;

  // 5. Parse structured response
  const parsed = parseAgentResponse(rawAnswer);

  // 6. Save to DynamoDB
  await saveChatHistory(sessionId, question, rawAnswer);

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    body: JSON.stringify(parsed)
  };
};
```

---

## 7. System Prompt Design

```
You are an expert data analyst assistant. You are given a summary of a CSV dataset
and must answer the user's question clearly and accurately.

DATASET SUMMARY:
- Filename: {filename}
- Total rows: {rows}
- Total columns: {columns}
- Column details:
  {colName}: type={type}, min={min}, max={max}, mean={mean}, nulls={nulls}
- First 5 rows (sample):
  {sampleRows}

INSTRUCTIONS:
1. Answer the user's question in plain English (2-5 sentences max).
2. Always reference specific values from the data in your answer.
3. If you recommend a chart, output it in this exact JSON block at the end:
   CHART_HINT: {"type":"bar","xCol":"region","yCol":"sales","title":"..."}
4. If you detect anomalies or important rows, output:
   HIGHLIGHT_ROWS: [rowIndex1, rowIndex2, ...]
5. End your response with CONFIDENCE: high | medium | low
6. Do not invent data. If you cannot answer from the summary, say so clearly.
```

---

## 8. Prompt Engineering Strategies

### Strategy 1 — Data Injection
Inject a compact statistical summary (not raw rows) into every prompt to stay within token limits:

```javascript
function buildSystemPrompt(summary) {
  const colDetails = summary.columns.map(c =>
    `  - ${c.name}: type=${c.type}, min=${c.min}, max=${c.max}, mean=${c.mean?.toFixed(2)}, nulls=${c.nulls}`
  ).join('\n');

  return `You are a data analyst. Dataset: ${summary.filename}
Rows: ${summary.rowCount} | Columns: ${summary.columnCount}
${colDetails}
Sample rows: ${JSON.stringify(summary.preview.slice(0,3))}`;
}
```

### Strategy 2 — Structured Output Parsing
Ask Claude to always end with structured JSON blocks so the frontend can act on them:

```javascript
function parseAgentResponse(raw) {
  const answerMatch = raw.split('CHART_HINT:')[0].trim();
  const chartMatch = raw.match(/CHART_HINT:\s*(\{.*?\})/s);
  const rowMatch = raw.match(/HIGHLIGHT_ROWS:\s*(\[.*?\])/s);
  const confMatch = raw.match(/CONFIDENCE:\s*(high|medium|low)/i);

  return {
    answer: answerMatch,
    chartHint: chartMatch ? JSON.parse(chartMatch[1]) : null,
    highlightedRows: rowMatch ? JSON.parse(rowMatch[1]) : [],
    confidence: confMatch ? confMatch[1].toLowerCase() : 'medium'
  };
}
```

### Strategy 3 — Multi-turn Memory
Send the last 6 messages of conversation history with every request so the agent maintains context:

```javascript
const trimmedHistory = history.slice(-6);
```

---

## 9. CSV Parsing Utility

### File: `agent/utils/csvParser.js`

```javascript
const Papa = require('papaparse');
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');

const s3 = new S3Client({ region: 'ap-south-1' });

async function getDataSummary(fileId) {
  // Fetch CSV from S3
  const obj = await s3.send(new GetObjectCommand({
    Bucket: process.env.CSV_BUCKET,
    Key: `uploads/${fileId}.csv`
  }));

  const csvText = await obj.Body.transformToString();
  const { data, meta } = Papa.parse(csvText, { header: true, dynamicTyping: true, skipEmptyLines: true });

  // Build column statistics
  const columns = meta.fields.map(field => {
    const vals = data.map(r => r[field]).filter(v => v !== null && v !== '');
    const isNum = vals.every(v => typeof v === 'number');
    const numVals = isNum ? vals : [];

    return {
      name: field,
      type: isNum ? 'num' : 'str',
      nulls: data.length - vals.length,
      min: isNum ? Math.min(...numVals) : null,
      max: isNum ? Math.max(...numVals) : null,
      mean: isNum ? numVals.reduce((a,b) => a+b, 0) / numVals.length : null,
      unique: new Set(vals).size
    };
  });

  return {
    filename: `${fileId}.csv`,
    rowCount: data.length,
    columnCount: meta.fields.length,
    columns,
    preview: data.slice(0, 5)
  };
}

module.exports = { getDataSummary };
```

---

## 10. DynamoDB Schema

**Table:** `chat_sessions`

| Attribute | Type | Description |
|---|---|---|
| `sessionId` | String (PK) | Unique session identifier |
| `fileId` | String | Associated CSV file |
| `messages` | List | Array of {role, content, timestamp} |
| `createdAt` | String | ISO timestamp |
| `updatedAt` | String | ISO timestamp |
| `ttl` | Number | Auto-expire after 7 days |

---

## 11. Security Design

| Concern | Solution |
|---|---|
| API Key exposure | Stored in AWS SSM Parameter Store, fetched at Lambda cold start |
| CSV data privacy | Files stored in private S3 bucket, accessed via pre-signed URLs only |
| CORS | API Gateway configured for frontend domain only |
| Rate limiting | API Gateway usage plan: 100 req/min per IP |
| Input validation | Lambda validates fileId, sanitises question string (max 500 chars) |
| Auth (Phase 2) | AWS Cognito JWT token verified in Lambda authorizer |

---

## 12. Error Handling

| Error | Lambda Response | Frontend Display |
|---|---|---|
| CSV not found in S3 | 404 + message | "File session expired, please re-upload" |
| Claude API timeout | 504 + retry flag | "Agent is slow, retrying..." |
| Claude API error | 502 + message | "AI agent unavailable, try again" |
| Invalid question | 400 + message | "Please ask a question about your data" |
| File too large | 413 + message | "CSV must be under 10MB" |

---

## 13. Cost Estimate (AWS + Anthropic)

| Service | Usage assumption | Est. monthly cost |
|---|---|---|
| Lambda | 1000 invocations/day, 2s avg | ~$0.50 |
| API Gateway | 30,000 requests/month | ~$1.05 |
| S3 | 500MB storage + requests | ~$0.50 |
| DynamoDB | On-demand, low traffic | ~$0.25 |
| CloudFront | 10GB transfer | ~$0.85 |
| Anthropic API | ~5000 tokens/request × 1000 req | ~$15–25 |
| **Total** | | **~$18–28/month** |

---

## 14. Development Phases

### Phase 1 — Core Agent (Week 1–2)
- Set up Lambda + API Gateway
- Implement CSV upload to S3
- Build `getDataSummary` utility
- Integrate Claude API with basic system prompt
- Return plain text answers

### Phase 2 — Structured Output (Week 3)
- Add `CHART_HINT` and `HIGHLIGHT_ROWS` parsing
- Connect chart hints to frontend Chart.js renderer
- Add multi-turn history support via DynamoDB

### Phase 3 — Smart Suggestions (Week 4)
- Build `/agent/suggestions` endpoint
- Auto-generate 4 suggested questions on CSV upload
- Add confidence indicator to responses

### Phase 4 — Polish & Deploy (Week 5)
- Add error handling and retries
- Set up CloudWatch alarms
- Secure API key in SSM
- Load test with Artillery
- Deploy to production

---

## 15. Testing Plan

| Test type | Tool | What to test |
|---|---|---|
| Unit tests | Jest | CSV parser, prompt builder, response parser |
| Integration tests | Jest + AWS SDK mocks | Lambda handler end-to-end |
| API tests | Postman / Thunder Client | All endpoints with valid + invalid inputs |
| Load tests | Artillery | 50 concurrent users, sustained for 5 min |
| Prompt tests | Manual | 20 diverse questions across 3 different datasets |

---

*Document version: 1.0 | Project: AI Cloud Data Visualizer*