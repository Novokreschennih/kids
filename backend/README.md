# Slogomir backend

Yandex Cloud Function + YDB backend for parent accounts, device-bound licenses and
future PRO access checks.

## Production contour

All resources live in the separate folder `slogomir`:

| Resource | Value |
| --- | --- |
| Folder | `b1gui2u4i86j79b6supq` |
| YDB database | `etn95n7l1pv9f493rhed` |
| Function | `d4e5hflebdig92ru2ulk` (`slogomir-api`) |
| API Gateway | `d5dpl74ujr4hjmhhvo5j` (`slogomir-api-gw`) |
| API URL | `https://d5dpl74ujr4hjmhhvo5j.uvah0e6r.apigw.yandexcloud.net` |
| Runtime service account | `aje87e0mj36uvnds57ko` |
| Gateway service account | `ajesfj1bfv0oe1ji78ua` |
| Function bundle bucket | `slogomir-function` |
| App URL | `https://app.slogomir.ru` |
| Landing | `https://slogomir.ru` |
| Lockbox secret | `e6qdbns1p34c07ijn2vt` (`slogomir-secrets`: `LICENSE_KEY_SECRET`, `SESSION_SECRET`, `ADMIN_TOKEN`, `MONECLE_SECRET`) |

Do not use the Tachiscope YDB, functions or secrets. This backend is a separate
folder and a separate set of service accounts.

Lockbox charges for every stored secret version (about 19.7 ₽ per version per
month). Keep one active version; after rotating a secret, schedule destruction
of the previous version. The function should reference the current version.

## Endpoints

All endpoints are JSON and require `Content-Type: application/json`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Liveness |
| `POST` | `/account/register` | Email/password account registration |
| `POST` | `/account/login` | Login, returns bearer token |
| `POST` | `/account/logout` | Revoke current session |
| `GET` | `/account/me` | Account, licenses and devices |
| `POST` | `/license/activate` | Bind a license key to this device |
| `GET` | `/license/status` | Same account payload |
| `POST` | `/license/deactivate` | Unbind a device |
| `POST` | `/checkout/monecle` | Open the selected Monecle product page (auth required) |
| `POST` | `/monecle/webhook` | Optional Monecle webhook |
| `POST` | `/cron/monecle` | Manual polling run (`X-Admin-Token`) |
| `POST` | `/admin/licenses` | Manual early-access key issue |

Protected routes use `Authorization: Bearer <token>`.

## AI/TTS access checks

Netlify Functions (`netlify/lib/access.ts`) call `GET /license/status` with the
parent session token, then require an active license whose `devices` list
contains the request's `X-Device-Id`. Daily per-license quotas are stored in
Netlify Blobs. The backend stays the source of truth for accounts, licenses and
device binding; no additional AI endpoint is required for this check.

`/admin/licenses` additionally requires `x-admin-token` and
`ALLOW_ADMIN_ISSUE=1`. The admin token is stored in Lockbox, never in this repo.

## Plans

| Plan | Devices | Child profiles |
| --- | ---: | ---: |
| `pro` | 2 | 3 |
| `family` | 5 | 5 |

Keys look like `SLOG-XXXX-XXXX-XXXX` and are deterministic from the order id
through `LICENSE_KEY_SECRET`. Yearly expiry is set by the issuer.

## Deploy

Prerequisites: `yc` profile with admin access to the `slogomir` folder, Node 22.

```bash
cd backend
npm install
rm -f function.zip
zip -qr function.zip src package.json node_modules

yc storage s3 cp function.zip s3://slogomir-function/function.zip

yc serverless function version create \
  --function-id d4e5hflebdig92ru2ulk \
  --runtime nodejs22 \
  --entrypoint src/index.handler \
  --memory 256m \
  --execution-timeout 30s \
  --service-account-id aje87e0mj36uvnds57ko \
  --package-bucket-name slogomir-function \
  --package-object-name function.zip \
  --environment YDB_ENDPOINT=grpcs://ydb.serverless.yandexcloud.net:2135 \
  --environment YDB_DATABASE=/ru-central1/b1gi5is3eatusigl194c/etn95n7l1pv9f493rhed \
  --environment PUBLIC_APP_URL=https://app.slogomir.ru \
  --environment PUBLIC_API_URL=https://d5dpl74ujr4hjmhhvo5j.uvah0e6r.apigw.yandexcloud.net \
  --environment ALLOWED_ORIGINS=https://app.slogomir.ru,https://slogomir.ru,https://www.slogomir.ru,https://slogomir-kids.netlify.app,http://localhost:3100,http://127.0.0.1:3100 \
  --environment ALLOW_ADMIN_ISSUE=1 \
  --environment ALLOW_UNSIGNED_WEBHOOK=0 \
  --environment MONECLE_USER_ID=24533 \
  --environment MONECLE_PRO_PRODUCT_ID=101729 \
  --environment MONECLE_FAMILY_PRODUCT_ID=101730 \
  --environment MONECLE_TEST_PRODUCT_ID=101731 \
  --environment MONECLE_API_URL=https://monecle.com/api/ \
  --environment MONECLE_RECONCILE_DAYS=90 \
  --environment PRO_PRICE_RUB=1490 \
  --environment FAMILY_PRICE_RUB=1990 \
  --secret id=e6qdbns1p34c07ijn2vt,key=LICENSE_KEY_SECRET,environment-variable=LICENSE_KEY_SECRET \
  --secret id=e6qdbns1p34c07ijn2vt,key=SESSION_SECRET,environment-variable=SESSION_SECRET \
  --secret id=e6qdbns1p34c07ijn2vt,key=ADMIN_TOKEN,environment-variable=ADMIN_TOKEN \
  --secret id=e6qdbns1p34c07ijn2vt,key=MONECLE_SECRET,environment-variable=MONECLE_SECRET \
  --folder-id b1gui2u4i86j79b6supq
```

Update the API Gateway after changing the spec:

```bash
sed -e 's/${FUNCTION_ID}/d4e5hflebdig92ru2ulk/' \
    -e 's/${GATEWAY_SERVICE_ACCOUNT_ID}/ajesfj1bfv0oe1ji78ua/' \
    api-gateway.yaml > /tmp/slogomir-api-gateway.yaml

yc serverless api-gateway update slogomir-api-gw \
  --spec /tmp/slogomir-api-gateway.yaml \
  --folder-id b1gui2u4i86j79b6supq
```

## Monecle polling timer

Create a separate scheduler service account and a one-minute timer after the
function is deployed:

```bash
yc iam service-account create \
  --name slogomir-scheduler \
  --folder-id b1gui2u4i86j79b6supq

yc serverless function add-access-binding \
  --id d4e5hflebdig92ru2ulk \
  --role serverless.functions.invoker \
  --service-account-id <SLOGOMIR_SCHEDULER_SA_ID> \
  --folder-id b1gui2u4i86j79b6supq

yc serverless trigger create timer slogomir-monecle-poll \
  --cron-expression '* * * * ? *' \
  --invoke-function-id d4e5hflebdig92ru2ulk \
  --invoke-function-tag '$latest' \
  --invoke-function-service-account-id <SLOGOMIR_SCHEDULER_SA_ID> \
  --folder-id b1gui2u4i86j79b6supq
```

The timer handler calls `pollMonecleOrders()` once a minute. A manual run:

```bash
curl -X POST \
  https://d5dpl74ujr4hjmhhvo5j.uvah0e6r.apigw.yandexcloud.net/cron/monecle \
  -H "x-admin-token: $ADMIN_TOKEN"
```

## Issue an early-access key

```bash
ADMIN_TOKEN=$(yc lockbox payload get --id e6qdbns1p34c07ijn2vt --key ADMIN_TOKEN)

curl -sS -X POST \
  https://d5dpl74ujr4hjmhhvo5j.uvah0e6r.apigw.yandexcloud.net/admin/licenses \
  -H 'Content-Type: application/json' \
  -H "x-admin-token: $ADMIN_TOKEN" \
  -d '{"email":"parent@example.com","plan":"family","orderId":"manual-001"}'
```

The response contains the `SLOG-...` key. `family` gives five devices and five
child profiles, `pro` gives two devices and three child profiles.

## Monecle

Checkout is account-bound: the parent opens the product page, enters the same
email as the account, and polling creates a lifetime license. The parent sees
it after refreshing the account panel. No email delivery is required for the
first version.

Current products:

| Plan | Monecle product | Card title |
| --- | --- | --- |
| PRO lifetime | `101729` | `Слогомир PRO — навсегда` |
| Family lifetime | `101730` | `Слогомир Семья — навсегда` |
| Test 10 ₽ | `101731` | `Слогомир — тестовая оплата` |

Product cards are filled through the documented `EditGood` API: title,
description, post-purchase content, order button and `success_url`. The API
does not upload product images; covers must be added in the Monecle cabinet.
`is_letter_content=1` makes Monecle email the post-purchase instructions.

Required environment variables:

- `MONECLE_SECRET` — stored in `slogomir-secrets`
  (`e6qdbns1p34c07ijn2vt`) вместе с остальными секретами функции;
- `MONECLE_USER_ID` — `24533`;
- `MONECLE_PRO_PRODUCT_ID` — `101729`;
- `MONECLE_FAMILY_PRODUCT_ID` — `101730`;
- optional `MONECLE_TEST_PRODUCT_ID` — `101731`. Remove it after E2E testing,
  because the test product issues a PRO license.

The primary payment channel is **polling** `GetOrders` once a minute, so no
product callback is required. A shared account-level callback is not used.
The checkout opens the product page at `https://monecle.com/buy/<product-id>`;
the parent must enter the same email as the account email. After payment the
polling timer creates a lifetime license and revokes it on refund.
`ALLOW_UNSIGNED_WEBHOOK=1` is only for local debugging; keep it `0` in production.

### Partner program

Both paid products are configured for the Monecle partner program:

- one level — **40%** of the order amount;
- second level — **0%** (disabled);
- minimum partner sales — `0`.

The values are set through `EditGood` in `comission_1_value_1/2` (40%) and
`comission_2_value_1/2` (0) with type `0` (percent). Product `landing_url`
points to `https://slogomir.ru/`.

Partner registration link used by the app:
`https://monecle.com/cabinet/register/?ph=xB2eWRXaSicNQM5G`.

Partner registration, verification, links, statistics and payouts are handled by
Monecle. The app only shows the program page at `/partners`; it does not store
partner data or pay commissions. To attribute referrals that start on the app
itself, add the Monecle “Код на сайт” snippet and a cookie notice first.

## Known limitations

- Password accounts are an early-access flow; email verification and password
  reset are not implemented yet.
- Monecle polling is implemented; the Yandex Cloud timer invokes it once a
  minute. The webhook is optional.
- The test product `101731` issues a lifetime PRO license and must be removed
  after the E2E test.
- AI/TTS still run as Netlify Functions. They verify the parent session and an
  active device-bound license through `GET /license/status`, with daily quotas
  stored in Netlify Blobs. A dedicated Polza key, monthly limits and moving
  AI/TTS into the Yandex Cloud backend are not implemented yet.
- Do not treat a waitlist entry or a manually issued key as a completed payment
  unless the owner confirms the payment separately.
