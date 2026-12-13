const path = require('path');
const readline = require('readline');
const mongoose = require('mongoose');
const connectDatabase = require('../../database/connection');
const { createAdminAccount } = require('../src/services/adminBootstrapService');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

function promptText(question) {
  const interfaceInstance = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    interfaceInstance.question(question, (answer) => {
      interfaceInstance.close();
      resolve(answer.trim());
    });
  });
}

function promptSecret(question) {
  const input = process.stdin;
  const output = process.stdout;
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    return Promise.reject(new Error('Run the admin creation command in an interactive terminal'));
  }

  return new Promise((resolve, reject) => {
    let value = '';
    const cleanup = () => {
      input.off('data', onData);
      input.setRawMode(false);
      input.pause();
    };
    const onData = (chunk) => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') {
          cleanup();
          output.write('\n');
          reject(new Error('Admin creation cancelled'));
          return;
        }
        if (character === '\r' || character === '\n') {
          cleanup();
          output.write('\n');
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1);
        } else if (character >= ' ') {
          value += character;
        }
      }
    };

    output.write(question);
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

async function main() {
  let connected = false;
  try {
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
      throw new Error('Run the admin creation command in an interactive terminal');
    }
    const name = await promptText('Administrator name: ');
    const email = await promptText('Administrator email: ');
    const password = await promptSecret('Administrator password (input hidden): ');

    await connectDatabase(process.env.MONGO_URI);
    connected = true;
    const admin = await createAdminAccount({ name, email, password });
    console.log(`Administrator account created for ${admin.email}.`);
  } finally {
    if (connected) await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(`Admin creation failed: ${error.message}`);
  process.exitCode = 1;
});
