'use strict';

const PLANS = {
  pro: {
    id: 'pro',
    label: 'PRO',
    maxDevices: 2,
    childLimit: 3,
    priceRub: Number(process.env.PRO_PRICE_RUB || 2490),
  },
  family: {
    id: 'family',
    label: 'Семья',
    maxDevices: 5,
    childLimit: 5,
    priceRub: Number(process.env.FAMILY_PRICE_RUB || 3990),
  },
};

module.exports = { PLANS };
