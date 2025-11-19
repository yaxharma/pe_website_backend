import serverless from 'serverless-http';
import { app } from '../server.js';

// Export the serverless handler for Vercel
export default serverless(app);

