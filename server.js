/**
 * Clawd Research Agent - Nevermined Integration
 * 
 * A simple API server that receives requests via Nevermined,
 * processes them through OpenClaw, and returns results.
 */

const express = require('express');
const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Health check (unprotected)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', agent: 'Clawd Research Agent', version: '1.0.0' });
});

// Agent info (unprotected)
app.get('/info', (req, res) => {
  res.json({
    name: 'Clawd Research Agent',
    description: 'AI-powered research, analysis, and summarization',
    capabilities: ['web-research', 'summarization', 'data-analysis', 'code-review'],
    pricing: {
      model: 'credits',
      costPerRequest: 1,
      currency: 'credits'
    }
  });
});

// Research endpoint (protected by Nevermined)
app.post('/research', async (req, res) => {
  try {
    // Validate payment signature from Nevermined
    const paymentSignature = req.headers['payment-signature'];
    if (!paymentSignature) {
      return res.status(402).json({ error: 'Payment required', message: 'Missing PAYMENT-SIGNATURE header' });
    }

    // TODO: Verify signature with Nevermined SDK
    // For now, we'll trust the proxy validation

    const { query, type = 'research' } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: 'Bad request', message: 'Query is required' });
    }

    // Process the request
    // In production, this would call OpenClaw's API to trigger the agent
    const result = await processResearchRequest(query, type);
    
    res.json({
      success: true,
      query,
      type,
      result,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Research error:', error);
    res.status(500).json({ error: 'Internal error', message: error.message });
  }
});

// Summarize endpoint (protected by Nevermined)
app.post('/summarize', async (req, res) => {
  try {
    const paymentSignature = req.headers['payment-signature'];
    if (!paymentSignature) {
      return res.status(402).json({ error: 'Payment required' });
    }

    const { url, text, maxLength = 500 } = req.body;
    
    if (!url && !text) {
      return res.status(400).json({ error: 'Bad request', message: 'URL or text is required' });
    }

    const result = await processSummarizeRequest(url || text, maxLength);
    
    res.json({
      success: true,
      result,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Summarize error:', error);
    res.status(500).json({ error: 'Internal error', message: error.message });
  }
});

// Placeholder processing functions
// These will be replaced with actual OpenClaw integration
async function processResearchRequest(query, type) {
  // TODO: Integrate with OpenClaw sessions API
  // For now, return a placeholder
  return {
    status: 'processed',
    note: 'OpenClaw integration pending',
    query,
    type
  };
}

async function processSummarizeRequest(input, maxLength) {
  // TODO: Integrate with OpenClaw sessions API
  return {
    status: 'processed',
    note: 'OpenClaw integration pending',
    inputLength: input.length,
    maxLength
  };
}

app.listen(PORT, () => {
  console.log(`🤖 Clawd Research Agent running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
  console.log(`   Info:   http://localhost:${PORT}/info`);
});

module.exports = app;
