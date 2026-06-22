// db/client.js
// Single shared Prisma client instance for the whole app.
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

module.exports = { prisma };
