'use strict';

const {
  Driver,
  getCredentialsFromEnv,
  TableDescription,
  Column,
  Types,
  TypedValues,
  TypedData,
} = require('ydb-sdk');

const endpoint = process.env.YDB_ENDPOINT;
const database = process.env.YDB_DATABASE;

let driver;
let schemaPromise;

function getDriver() {
  if (!endpoint || !database) {
    throw new Error('YDB_ENDPOINT and YDB_DATABASE are required');
  }
  if (!driver) {
    driver = new Driver({
      endpoint,
      database,
      authService: getCredentialsFromEnv(),
    });
  }
  return driver;
}

async function withSession(callback) {
  const currentDriver = getDriver();
  await currentDriver.ready();
  return currentDriver.tableClient.withSession(callback);
}

function firstRow(resultSets) {
  if (!resultSets || resultSets.length === 0) return null;
  const rows = TypedData.createNativeObjects(resultSets[0]);
  return rows.length > 0 ? rows[0] : null;
}

function asString(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object' && typeof value.toString === 'function') {
    return value.toString();
  }
  return String(value);
}

function asNumber(value) {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  if (typeof value.toNumber === 'function') return value.toNumber();
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function createTableIfMissing(session, path, description) {
  try {
    await session.describeTable(path);
    return;
  } catch {
    // Table does not exist yet.
  }
  try {
    await session.createTable(path, description);
  } catch (error) {
    if (!/already exists/i.test(String(error && error.message))) {
      throw error;
    }
  }
}

async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = createSchema().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

async function createSchema() {
  const currentDriver = getDriver();
  await currentDriver.ready();

  await currentDriver.tableClient.withSession(async (session) => {
    await createTableIfMissing(
      session,
      'accounts',
      new TableDescription()
        .withColumns(
          new Column('email', Types.UTF8),
          new Column('password_salt', Types.UTF8),
          new Column('password_hash', Types.UTF8),
          new Column('status', Types.UTF8),
          new Column('created_at', Types.UINT64),
          new Column('updated_at', Types.UINT64)
        )
        .withPrimaryKeys('email')
    );

    await createTableIfMissing(
      session,
      'sessions',
      new TableDescription()
        .withColumns(
          new Column('session_hash', Types.UTF8),
          new Column('email', Types.UTF8),
          new Column('created_at', Types.UINT64),
          new Column('expires_at', Types.UINT64),
          new Column('revoked', Types.UINT64),
          new Column('device_id', Types.UTF8),
          new Column('user_agent', Types.UTF8)
        )
        .withPrimaryKeys('session_hash')
    );

    await createTableIfMissing(
      session,
      'licenses',
      new TableDescription()
        .withColumns(
          new Column('license_key', Types.UTF8),
          new Column('order_id', Types.UTF8),
          new Column('email', Types.UTF8),
          new Column('plan', Types.UTF8),
          new Column('status', Types.UTF8),
          new Column('expires_at', Types.UINT64),
          new Column('max_devices', Types.UINT64),
          new Column('child_limit', Types.UINT64),
          new Column('created_at', Types.UINT64),
          new Column('updated_at', Types.UINT64)
        )
        .withPrimaryKeys('license_key')
    );

    await createTableIfMissing(
      session,
      'account_licenses',
      new TableDescription()
        .withColumns(
          new Column('email', Types.UTF8),
          new Column('license_key', Types.UTF8),
          new Column('plan', Types.UTF8),
          new Column('status', Types.UTF8),
          new Column('expires_at', Types.UINT64),
          new Column('max_devices', Types.UINT64),
          new Column('child_limit', Types.UINT64),
          new Column('created_at', Types.UINT64)
        )
        .withPrimaryKeys('email', 'license_key')
    );

    await createTableIfMissing(
      session,
      'devices',
      new TableDescription()
        .withColumns(
          new Column('license_key', Types.UTF8),
          new Column('device_id', Types.UTF8),
          new Column('email', Types.UTF8),
          new Column('device_name', Types.UTF8),
          new Column('created_at', Types.UINT64),
          new Column('last_seen_at', Types.UINT64)
        )
        .withPrimaryKeys('license_key', 'device_id')
    );

    await createTableIfMissing(
      session,
      'orders',
      new TableDescription()
        .withColumns(
          new Column('order_id', Types.UTF8),
          new Column('email', Types.UTF8),
          new Column('plan', Types.UTF8),
          new Column('product_id', Types.UTF8),
          new Column('amount', Types.UTF8),
          new Column('currency', Types.UTF8),
          new Column('status', Types.UTF8),
          new Column('license_key', Types.UTF8),
          new Column('paid_at', Types.UINT64),
          new Column('created_at', Types.UINT64),
          new Column('updated_at', Types.UINT64),
          new Column('raw', Types.UTF8)
        )
        .withPrimaryKeys('order_id')
    );
  });
}

async function getAccount(email) {
  return withSession(async (session) => {
    const result = await session.executeQuery(
      `DECLARE $email AS Utf8;
       SELECT * FROM accounts WHERE email = $email;`,
      { $email: TypedValues.utf8(email) }
    );
    const row = firstRow(result.resultSets);
    if (!row) return null;
    return {
      email: asString(row.email),
      passwordSalt: asString(row.password_salt),
      passwordHash: asString(row.password_hash),
      status: asString(row.status),
      createdAt: asNumber(row.created_at),
      updatedAt: asNumber(row.updated_at),
    };
  });
}

async function upsertAccount(account) {
  return withSession(async (session) => {
    await session.executeQuery(
      `DECLARE $email AS Utf8;
       DECLARE $password_salt AS Utf8;
       DECLARE $password_hash AS Utf8;
       DECLARE $status AS Utf8;
       DECLARE $created_at AS Uint64;
       DECLARE $updated_at AS Uint64;
       UPSERT INTO accounts (email, password_salt, password_hash, status, created_at, updated_at)
       VALUES ($email, $password_salt, $password_hash, $status, $created_at, $updated_at);`,
      {
        $email: TypedValues.utf8(account.email),
        $password_salt: TypedValues.utf8(account.passwordSalt),
        $password_hash: TypedValues.utf8(account.passwordHash),
        $status: TypedValues.utf8(account.status || 'active'),
        $created_at: TypedValues.uint64(account.createdAt || 0),
        $updated_at: TypedValues.uint64(account.updatedAt || 0),
      }
    );
  });
}

async function createSession(sessionRecord) {
  return withSession(async (session) => {
    await session.executeQuery(
      `DECLARE $session_hash AS Utf8;
       DECLARE $email AS Utf8;
       DECLARE $created_at AS Uint64;
       DECLARE $expires_at AS Uint64;
       DECLARE $revoked AS Uint64;
       DECLARE $device_id AS Utf8;
       DECLARE $user_agent AS Utf8;
       UPSERT INTO sessions
         (session_hash, email, created_at, expires_at, revoked, device_id, user_agent)
       VALUES
         ($session_hash, $email, $created_at, $expires_at, $revoked, $device_id, $user_agent);`,
      {
        $session_hash: TypedValues.utf8(sessionRecord.sessionHash),
        $email: TypedValues.utf8(sessionRecord.email),
        $created_at: TypedValues.uint64(sessionRecord.createdAt),
        $expires_at: TypedValues.uint64(sessionRecord.expiresAt),
        $revoked: TypedValues.uint64(0),
        $device_id: TypedValues.utf8(sessionRecord.deviceId || ''),
        $user_agent: TypedValues.utf8(sessionRecord.userAgent || ''),
      }
    );
  });
}

async function getSession(sessionHash) {
  return withSession(async (session) => {
    const result = await session.executeQuery(
      `DECLARE $session_hash AS Utf8;
       SELECT * FROM sessions WHERE session_hash = $session_hash;`,
      { $session_hash: TypedValues.utf8(sessionHash) }
    );
    const row = firstRow(result.resultSets);
    if (!row) return null;
    return {
      sessionHash: asString(row.session_hash),
      email: asString(row.email),
      createdAt: asNumber(row.created_at),
      expiresAt: asNumber(row.expires_at),
      revoked: asNumber(row.revoked),
      deviceId: asString(row.device_id),
      userAgent: asString(row.user_agent),
    };
  });
}

async function revokeSession(sessionHash, now) {
  return withSession(async (session) => {
    await session.executeQuery(
      `DECLARE $session_hash AS Utf8;
       DECLARE $revoked AS Uint64;
       UPDATE sessions SET revoked = $revoked WHERE session_hash = $session_hash;`,
      {
        $session_hash: TypedValues.utf8(sessionHash),
        $revoked: TypedValues.uint64(now),
      }
    );
  });
}

async function getLicense(licenseKey) {
  return withSession(async (session) => {
    const result = await session.executeQuery(
      `DECLARE $license_key AS Utf8;
       SELECT * FROM licenses WHERE license_key = $license_key;`,
      { $license_key: TypedValues.utf8(licenseKey) }
    );
    const row = firstRow(result.resultSets);
    if (!row) return null;
    return {
      licenseKey: asString(row.license_key),
      orderId: asString(row.order_id),
      email: asString(row.email),
      plan: asString(row.plan),
      status: asString(row.status),
      expiresAt: asNumber(row.expires_at),
      maxDevices: asNumber(row.max_devices),
      childLimit: asNumber(row.child_limit),
      createdAt: asNumber(row.created_at),
      updatedAt: asNumber(row.updated_at),
    };
  });
}

async function upsertLicense(license) {
  return withSession(async (session) => {
    await session.executeQuery(
      `DECLARE $license_key AS Utf8;
       DECLARE $order_id AS Utf8;
       DECLARE $email AS Utf8;
       DECLARE $plan AS Utf8;
       DECLARE $status AS Utf8;
       DECLARE $expires_at AS Uint64;
       DECLARE $max_devices AS Uint64;
       DECLARE $child_limit AS Uint64;
       DECLARE $created_at AS Uint64;
       DECLARE $updated_at AS Uint64;
       UPSERT INTO licenses
         (license_key, order_id, email, plan, status, expires_at, max_devices, child_limit, created_at, updated_at)
       VALUES
         ($license_key, $order_id, $email, $plan, $status, $expires_at, $max_devices, $child_limit, $created_at, $updated_at);`,
      {
        $license_key: TypedValues.utf8(license.licenseKey),
        $order_id: TypedValues.utf8(license.orderId || ''),
        $email: TypedValues.utf8(license.email),
        $plan: TypedValues.utf8(license.plan),
        $status: TypedValues.utf8(license.status),
        $expires_at: TypedValues.uint64(license.expiresAt),
        $max_devices: TypedValues.uint64(license.maxDevices),
        $child_limit: TypedValues.uint64(license.childLimit),
        $created_at: TypedValues.uint64(license.createdAt),
        $updated_at: TypedValues.uint64(license.updatedAt),
      }
    );

    await session.executeQuery(
      `DECLARE $email AS Utf8;
       DECLARE $license_key AS Utf8;
       DECLARE $plan AS Utf8;
       DECLARE $status AS Utf8;
       DECLARE $expires_at AS Uint64;
       DECLARE $max_devices AS Uint64;
       DECLARE $child_limit AS Uint64;
       DECLARE $created_at AS Uint64;
       UPSERT INTO account_licenses
         (email, license_key, plan, status, expires_at, max_devices, child_limit, created_at)
       VALUES
         ($email, $license_key, $plan, $status, $expires_at, $max_devices, $child_limit, $created_at);`,
      {
        $email: TypedValues.utf8(license.email),
        $license_key: TypedValues.utf8(license.licenseKey),
        $plan: TypedValues.utf8(license.plan),
        $status: TypedValues.utf8(license.status),
        $expires_at: TypedValues.uint64(license.expiresAt),
        $max_devices: TypedValues.uint64(license.maxDevices),
        $child_limit: TypedValues.uint64(license.childLimit),
        $created_at: TypedValues.uint64(license.createdAt),
      }
    );
  });
}

async function listAccountLicenses(email) {
  return withSession(async (session) => {
    const result = await session.executeQuery(
      `DECLARE $email AS Utf8;
       SELECT * FROM account_licenses WHERE email = $email;`,
      { $email: TypedValues.utf8(email) }
    );
    if (!result.resultSets || result.resultSets.length === 0) return [];
    return TypedData.createNativeObjects(result.resultSets[0]).map((row) => ({
      licenseKey: asString(row.license_key),
      plan: asString(row.plan),
      status: asString(row.status),
      expiresAt: asNumber(row.expires_at),
      maxDevices: asNumber(row.max_devices),
      childLimit: asNumber(row.child_limit),
      createdAt: asNumber(row.created_at),
    }));
  });
}

async function listDevices(licenseKey) {
  return withSession(async (session) => {
    const result = await session.executeQuery(
      `DECLARE $license_key AS Utf8;
       SELECT * FROM devices WHERE license_key = $license_key;`,
      { $license_key: TypedValues.utf8(licenseKey) }
    );
    if (!result.resultSets || result.resultSets.length === 0) return [];
    return TypedData.createNativeObjects(result.resultSets[0]).map((row) => ({
      deviceId: asString(row.device_id),
      email: asString(row.email),
      deviceName: asString(row.device_name),
      createdAt: asNumber(row.created_at),
      lastSeenAt: asNumber(row.last_seen_at),
    }));
  });
}

async function getDevice(licenseKey, deviceId) {
  return withSession(async (session) => {
    const result = await session.executeQuery(
      `DECLARE $license_key AS Utf8;
       DECLARE $device_id AS Utf8;
       SELECT * FROM devices WHERE license_key = $license_key AND device_id = $device_id;`,
      {
        $license_key: TypedValues.utf8(licenseKey),
        $device_id: TypedValues.utf8(deviceId),
      }
    );
    const row = firstRow(result.resultSets);
    if (!row) return null;
    return {
      deviceId: asString(row.device_id),
      email: asString(row.email),
      deviceName: asString(row.device_name),
      createdAt: asNumber(row.created_at),
      lastSeenAt: asNumber(row.last_seen_at),
    };
  });
}

async function upsertDevice(device) {
  return withSession(async (session) => {
    await session.executeQuery(
      `DECLARE $license_key AS Utf8;
       DECLARE $device_id AS Utf8;
       DECLARE $email AS Utf8;
       DECLARE $device_name AS Utf8;
       DECLARE $created_at AS Uint64;
       DECLARE $last_seen_at AS Uint64;
       UPSERT INTO devices
         (license_key, device_id, email, device_name, created_at, last_seen_at)
       VALUES
         ($license_key, $device_id, $email, $device_name, $created_at, $last_seen_at);`,
      {
        $license_key: TypedValues.utf8(device.licenseKey),
        $device_id: TypedValues.utf8(device.deviceId),
        $email: TypedValues.utf8(device.email),
        $device_name: TypedValues.utf8(device.deviceName || ''),
        $created_at: TypedValues.uint64(device.createdAt),
        $last_seen_at: TypedValues.uint64(device.lastSeenAt),
      }
    );
  });
}

async function getOrder(orderId) {
  return withSession(async (session) => {
    const result = await session.executeQuery(
      `DECLARE $order_id AS Utf8;
       SELECT * FROM orders WHERE order_id = $order_id;`,
      { $order_id: TypedValues.utf8(orderId) }
    );
    const row = firstRow(result.resultSets);
    if (!row) return null;
    return {
      orderId: asString(row.order_id),
      email: asString(row.email),
      plan: asString(row.plan),
      productId: asString(row.product_id),
      amount: asString(row.amount),
      currency: asString(row.currency),
      status: asString(row.status),
      licenseKey: asString(row.license_key),
      paidAt: asNumber(row.paid_at),
      createdAt: asNumber(row.created_at),
      updatedAt: asNumber(row.updated_at),
      raw: asString(row.raw),
    };
  });
}

async function upsertOrder(order) {
  return withSession(async (session) => {
    await session.executeQuery(
      `DECLARE $order_id AS Utf8;
       DECLARE $email AS Utf8;
       DECLARE $plan AS Utf8;
       DECLARE $product_id AS Utf8;
       DECLARE $amount AS Utf8;
       DECLARE $currency AS Utf8;
       DECLARE $status AS Utf8;
       DECLARE $license_key AS Utf8;
       DECLARE $paid_at AS Uint64;
       DECLARE $created_at AS Uint64;
       DECLARE $updated_at AS Uint64;
       DECLARE $raw AS Utf8;
       UPSERT INTO orders
         (order_id, email, plan, product_id, amount, currency, status, license_key,
          paid_at, created_at, updated_at, raw)
       VALUES
         ($order_id, $email, $plan, $product_id, $amount, $currency, $status, $license_key,
          $paid_at, $created_at, $updated_at, $raw);`,
      {
        $order_id: TypedValues.utf8(order.orderId),
        $email: TypedValues.utf8(order.email || ''),
        $plan: TypedValues.utf8(order.plan || ''),
        $product_id: TypedValues.utf8(order.productId || ''),
        $amount: TypedValues.utf8(order.amount || ''),
        $currency: TypedValues.utf8(order.currency || 'RUB'),
        $status: TypedValues.utf8(order.status || 'paid'),
        $license_key: TypedValues.utf8(order.licenseKey || ''),
        $paid_at: TypedValues.uint64(order.paidAt || 0),
        $created_at: TypedValues.uint64(order.createdAt || 0),
        $updated_at: TypedValues.uint64(order.updatedAt || 0),
        $raw: TypedValues.utf8(order.raw || ''),
      }
    );
  });
}

async function deleteDevice(licenseKey, deviceId) {
  return withSession(async (session) => {
    await session.executeQuery(
      `DECLARE $license_key AS Utf8;
       DECLARE $device_id AS Utf8;
       DELETE FROM devices WHERE license_key = $license_key AND device_id = $device_id;`,
      {
        $license_key: TypedValues.utf8(licenseKey),
        $device_id: TypedValues.utf8(deviceId),
      }
    );
  });
}

module.exports = {
  deleteDevice,
  ensureSchema,
  getAccount,
  getDevice,
  getLicense,
  getOrder,
  getSession,
  listAccountLicenses,
  listDevices,
  revokeSession,
  upsertAccount,
  upsertDevice,
  upsertLicense,
  createSession,
  upsertOrder,
};
