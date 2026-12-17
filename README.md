# Blanket Run
 
A serverless API that connects donated blanket bundles with shelters that need them, and makes sure **no bundle is ever claimed twice**.
 
Built for the AWS x WeMakeDevs Winter Hacks (Dec 17-20, 2026).
 
## The problem
 
In winter, donated blankets and shelter requests are usually coordinated through scattered phone calls and group chats. This causes real problems:
 
- Donors and volunteers don't know which shelters need blankets right now.
- Two volunteers can end up picking up the same donated bundle, while another shelter gets nothing.
- Nobody has a clear, shared view of what is available, what is claimed, and what has been delivered.
 
## The solution
 
Blanket Run is one shared source of truth:
 
1. Donated blanket bundles are listed with a collection point.
2. Shelters post requests for the blankets they need.
3. A volunteer claims a bundle for a request.
4. The system guarantees a bundle can only be claimed once, even if two volunteers tap "claim" at the same moment.
 
## Features
 
**Core (must work for the demo)**
- Add a donated bundle (collection point, item type, count)
- List all bundles and their status
- Create a shelter request
- Claim a bundle for a request, with no double-claiming (DynamoDB conditional write)
 
**Nice to have (only if time allows)**
- Filter bundles by status or collection point
- Mark a claimed bundle as delivered
- A minimal web page to use the API without curl
 
## Architecture
 
```
Client (curl / minimal UI)
        |
        v
API Gateway (REST API)
        |
        v
Lambda functions (TypeScript, Node.js 24)
        |
        v
DynamoDB (on-demand billing)
```
 
- Region: `ap-south-1` (Mumbai)
- Infrastructure as code with AWS SAM (`backend/template.yaml`)
- Each Lambda is given access to DynamoDB through an IAM policy in the template, with no passwords or connection strings
 
## Data model
 
**Bundle** (table partition key: `id`)
 
| Field | Type | Notes |
|---|---|---|
| id | string | generated unique id |
| collectionPoint | string | where the bundle can be picked up |
| itemType | string | e.g. blankets |
| count | number | how many items in the bundle |
| status | string | `available` or `claimed` |
| claimedBy | string | volunteer name, set when claimed |
 
**Request** (table partition key: `id`)
 
| Field | Type | Notes |
|---|---|---|
| id | string | generated unique id |
| shelterName | string | who needs the blankets |
| countNeeded | number | how many blankets they need |
| status | string | `open` or `fulfilled` |
| bundleId | string | set when a bundle is claimed for it |
 
## API
 
| Method | Path | What it does | Status |
|---|---|---|---|
| POST | /bundles | Add a donated bundle (status starts as `available`) | Day 1 |
| GET | /bundles | List all bundles | Day 1 |
| POST | /requests | Create a shelter request | Day 2 |
| POST | /bundles/{id}/claim | Claim a bundle for a request | Day 2 |
 
## How double-claiming is prevented
 
The claim operation updates the bundle with a condition: *only if its status is still `available`*. DynamoDB evaluates the condition and the write as one atomic step. If two volunteers claim the same bundle at once, one succeeds and the other gets a conflict error (HTTP 409).
 
## Project structure
 
```
blanket-run/
  README.md
  backend/
    template.yaml     # AWS SAM: API, Lambdas, DynamoDB table(s), permissions
    samconfig.toml    # deploy settings
    hello-world/      # Lambda source (TypeScript); will be renamed/split per endpoint
```
 
## Run and deploy
 
```
cd backend
sam build
sam deploy --guided
```
 
After deploying, the API URL appears in the stack Outputs.
 
## Try it
 
Replace `<API_URL>` with the URL from the deploy Outputs.
 
_Example requests will be added here once the endpoints are live._
 
## Roadmap
 
- [x] Dec 17: scaffold SAM project, table, `POST /bundles`, `GET /bundles`
- [ ] Dec 18: requests, claim endpoint with conditional write, minimal UI, deploy
- [ ] Dec 19-20: polish, demo video, README, submit
 
## Tech
 
AWS Lambda, Amazon API Gateway, Amazon DynamoDB, AWS SAM, TypeScript, Node.js 24
 