# Project Plan
## AI-Powered Cloud-Based Data Visualization Platform Using AWS and Claude AI Agent

---

## Project Overview

| Field | Detail |
|---|---|
| Project Title | AI-Powered Cloud-Based Data Visualization Platform Using AWS and Claude AI Agent |
| Type | Major Academic Project |
| Domain | Cloud Computing + Artificial Intelligence |
| Platform | AWS (S3, Lambda, API Gateway, DynamoDB, CloudFront) |
| AI Model | Claude claude-sonnet-4-20250514 (Anthropic) |
| Frontend | React 18 + Tailwind CSS + Chart.js |
| Duration | 5 Weeks |

---

## Problem Statement

Organizations and students working with tabular data (CSV files) lack an accessible, intelligent tool that can both visualize datasets and answer natural language questions about them — without requiring coding skills. Existing tools are either too complex (Tableau, Power BI) or too basic (Google Sheets). This project builds a serverless, cloud-hosted platform where any user can upload a CSV and immediately get interactive charts plus an AI agent that explains the data in plain English.

---

## Objectives

1. Build a fully serverless web application hosted on AWS
2. Allow users to upload CSV files and auto-generate interactive visualizations
3. Integrate a Claude AI agent that answers natural language questions about the dataset
4. Implement secure, scalable infrastructure using AWS best practices
5. Deliver a clean, responsive UI accessible to non-technical users

---

## System Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                          │
│         React App hosted on S3 + CloudFront CDN              │
└───────────────────────────┬──────────────────────────────────┘
                            │ HTTPS
┌───────────────────────────▼──────────────────────────────────┐
│                      API LAYER                               │
│              AWS API Gateway (REST API)                      │
│    /upload     /agent/chat     /agent/suggestions            │
└───────────────────────────┬──────────────────────────────────┘
                            │ invoke
┌───────────────────────────▼──────────────────────────────────┐
│                     COMPUTE LAYER                            │
│              AWS Lambda Functions (Node.js 20)               │
│   uploadHandler   │   agentHandler   │   suggestHandler      │
└──────┬────────────┴────────┬─────────┴──────────────────────┘
       │                     │
┌──────▼──────┐    ┌─────────▼──────┐    ┌────────────────────┐
│   AWS S3    │    │ Anthropic API  │    │    DynamoDB        │
│ CSV Storage │    │ Claude Agent   │    │  Chat History      │
│ & Frontend  │    │                │    │                    │
└─────────────┘    └────────────────┘    └────────────────────┘
                                                    │
                                         ┌──────────▼─────────┐
                                         │    CloudWatch      │
                                         │  Logs & Monitoring │
                                         └────────────────────┘
```

---

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React 18 | SPA framework |
| Styling | Tailwind CSS | UI components |
| Charts | Chart.js 4 | Data visualizations |
| CSV Parsing | PapaParse | Client-side CSV reading |
| HTTP | Axios | API calls |
| Backend | AWS Lambda (Node.js 20) | Serverless compute |
| API | AWS API Gateway | REST endpoints |
| Storage | AWS S3 | CSV files + static frontend |
| CDN | AWS CloudFront | Fast global delivery |
| Database | AWS DynamoDB | Chat history persistence |
| AI | Anthropic Claude API | Natural language analysis |
| IaC | AWS CloudFormation | Infrastructure as Code |
| Monitoring | AWS CloudWatch | Logs and alarms |
| Secrets | AWS SSM Parameter Store | API key management |

---

## Project Phases & Timeline

### Phase 1 — Setup & Infrastructure (Week 1)

**Goal:** Provision all AWS resources and deploy skeleton frontend.

Tasks:
- Create AWS account and IAM roles with least-privilege policies
- Set up S3 buckets: one for CSV uploads, one for frontend hosting
- Configure CloudFront distribution pointing to frontend S3 bucket
- Create API Gateway with three routes: POST /upload, POST /agent/chat, GET /agent/suggestions
- Create Lambda functions (empty handlers) for each route
- Create DynamoDB table `chat_sessions` with TTL enabled
- Store Anthropic API key in SSM Parameter Store
- Deploy blank React app to S3 via GitHub Actions CI/CD
- Set up CloudWatch log groups for all Lambda functions

Deliverable: Live URL (CloudFront), all AWS resources created, empty API returning 200

---

### Phase 2 — CSV Upload & Visualization (Week 2)

**Goal:** Users can upload a CSV and see charts.

Tasks:
- Build React upload screen with drag-and-drop zone
- Implement PapaParse CSV parsing on client side
- Build stat cards component (rows, columns, types)
- Build chart controls (type selector, axis selectors)
- Render Chart.js bar, line, pie, scatter charts
- Build data table preview component with type badges
- Implement `uploadHandler` Lambda: receive base64 CSV, store to S3, return parsed summary
- Connect React frontend to `/upload` API endpoint

Deliverable: Working upload + visualization flow end to end

---

### Phase 3 — AI Agent Integration (Week 3)

**Goal:** Users can ask questions about their dataset in natural language.

Tasks:
- Implement `agentHandler` Lambda with Claude API integration
- Build system prompt with dataset summary injection
- Implement structured output parsing (CHART_HINT, HIGHLIGHT_ROWS, CONFIDENCE)
- Build DynamoDB read/write for chat history
- Build React agent chat panel (collapsible drawer)
- Implement multi-turn conversation with history passed on each request
- Connect chart hints: when agent suggests a chart, auto-render it
- Implement row highlighting in data table based on HIGHLIGHT_ROWS

Deliverable: Working AI chat that answers questions and updates charts

---

### Phase 4 — Smart Suggestions & Polish (Week 4)

**Goal:** Make the experience feel intelligent and polished.

Tasks:
- Implement `suggestHandler` Lambda: generate 4 smart questions on upload
- Display suggested questions as pill buttons in chat panel
- Add loading states, skeleton screens, error toasts throughout UI
- Implement export: download chart as PNG (html2canvas), export summary as text
- Add left sidebar with column explorer and file info
- Add "Ask AI about this chart" button on chart canvas
- Implement responsive layout for tablet screens
- Write input validation and error handling in all Lambda functions
- Add API Gateway rate limiting (100 req/min)

Deliverable: Polished, fully featured application

---

### Phase 5 — Testing & Documentation (Week 5)

**Goal:** Ensure reliability and prepare for submission.

Tasks:
- Write Jest unit tests for CSV parser, prompt builder, response parser
- Write Postman collection for all API endpoints
- Run load test with Artillery (50 concurrent users)
- Test with 5 different real-world CSV datasets
- Fix bugs found during testing
- Write README with setup instructions
- Create architecture diagram (draw.io)
- Record demo video (5 minutes)
- Prepare project report and presentation slides

Deliverable: Tested app, documentation, demo video, final report

---

## File & Folder Structure

```
project-root/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── UploadZone.jsx
│   │   │   ├── StatCards.jsx
│   │   │   ├── ChartControls.jsx
│   │   │   ├── ChartCanvas.jsx
│   │   │   ├── DataTable.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   └── AgentPanel.jsx
│   │   ├── context/
│   │   │   └── AppContext.jsx
│   │   ├── utils/
│   │   │   ├── csvParser.js
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── tailwind.config.js
│   └── package.json
│
├── backend/
│   ├── handlers/
│   │   ├── uploadHandler.js
│   │   ├── agentHandler.js
│   │   └── suggestHandler.js
│   ├── utils/
│   │   ├── csvParser.js
│   │   ├── promptBuilder.js
│   │   ├── responseParser.js
│   │   └── dynamodb.js
│   ├── tests/
│   │   ├── csvParser.test.js
│   │   ├── promptBuilder.test.js
│   │   └── agentHandler.test.js
│   └── package.json
│
├── infrastructure/
│   ├── cloudformation.yaml
│   └── deploy.sh
│
├── docs/
│   ├── ui-design.md          ← see ui-design.md
│   ├── agents.md             ← see agents.md
│   └── project-plan.md       ← this file
│
├── .github/
│   └── workflows/
│       └── deploy.yml
│
└── README.md
```

---

## API Endpoints Summary

| Method | Endpoint | Description |
|---|---|---|
| POST | `/upload` | Upload CSV, returns parsed summary |
| POST | `/agent/chat` | Send question, get AI answer |
| GET | `/agent/suggestions` | Get suggested questions for dataset |

Full API spec is in `agents.md`.

---

## UI Screens Summary

| Screen | Description |
|---|---|
| Landing / Upload | Drag-and-drop CSV upload screen |
| Dashboard | Stats + Chart + Table view |
| Agent Panel | Collapsible AI chat drawer |
| Sidebar | Column explorer + export |

Full UI spec is in `ui-design.md`.

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Anthropic API rate limit exceeded | Medium | High | Add exponential backoff and retry logic in Lambda |
| Large CSV exceeds Lambda memory | Medium | Medium | Cap file size at 10MB, parse summary server-side |
| API Gateway cold start latency | Low | Medium | Use Lambda provisioned concurrency for agent handler |
| CORS errors in development | High | Low | Set correct headers in API Gateway and Lambda |
| Cost overrun | Low | Medium | Set AWS billing alert at $30/month |

---

## Evaluation Criteria

| Criteria | Weight |
|---|---|
| Functionality (all features working) | 30% |
| Cloud architecture (AWS services used correctly) | 25% |
| AI agent quality (accurate, useful responses) | 20% |
| UI/UX design quality | 15% |
| Documentation and presentation | 10% |

---

## References

- AWS Lambda Documentation — https://docs.aws.amazon.com/lambda
- Anthropic Claude API Docs — https://docs.anthropic.com
- Chart.js Documentation — https://www.chartjs.org/docs
- PapaParse Documentation — https://www.papaparse.com/docs
- React 18 Documentation — https://react.dev

---

*Document version: 1.0 | Author: [Your Name] | Date: April 2026*