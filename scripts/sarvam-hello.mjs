// One Sarvam chat call. Run: node --env-file=.env scripts/sarvam-hello.mjs
import { SarvamAIClient } from 'sarvamai';

if (!process.env.SARVAM_API_KEY) {
  console.error('SARVAM_API_KEY is empty. Paste your key into .env first.');
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY });

const response = await client.chat.completions({
  model: 'sarvam-105b-conversations',
  messages: [{ role: 'user', content: 'Namaste! Ek line mein batao: ASHA worker kaun hoti hai?' }],
});

console.log(response.choices[0].message.content);
