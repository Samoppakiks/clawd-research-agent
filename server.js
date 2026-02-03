/**
 * Clawd Research Agent - Nevermined Integration
 * 
 * A simple API server that receives requests via Nevermined,
 * processes them through OpenRouter (Claude/Gemini), and returns results.
 */

const express = require('express');
const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// API Configuration
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const SERPER_API_KEY = process.env.SERPER_API_KEY;
const MODEL = process.env.MODEL || 'google/gemini-flash-1.5'; // Cheap and fast

// Health check (unprotected)
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    agent: 'Clawd Research Agent', 
    version: '1.1.0',
    configured: !!OPENROUTER_API_KEY
  });
});

// Agent info (unprotected)
app.get('/info', (req, res) => {
  res.json({
    name: 'Clawd Research Agent',
    description: 'AI-powered research, analysis, and summarization powered by Claude',
    capabilities: ['web-research', 'summarization', 'data-analysis', 'question-answering'],
    pricing: {
      model: 'credits',
      costPerRequest: 1,
      currency: 'credits'
    },
    version: '1.1.0'
  });
});

// GET endpoint for simple research queries
app.get('/research', async (req, res) => {
  try {
    const topic = req.query.topic;
    
    if (!topic) {
      return res.status(400).json({ error: 'Bad request', message: 'Topic query parameter is required' });
    }

    const result = await processResearchRequest(topic, 'research');
    
    res.json({
      success: true,
      topic,
      result,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Research error:', error);
    res.status(500).json({ error: 'Internal error', message: error.message });
  }
});

// POST endpoint for research (protected by Nevermined)
app.post('/research', async (req, res) => {
  try {
    const { query, type = 'research' } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: 'Bad request', message: 'Query is required' });
    }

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

// Summarize endpoint
app.post('/summarize', async (req, res) => {
  try {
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

// Web search using Serper
async function webSearch(query) {
  if (!SERPER_API_KEY) {
    return null;
  }
  
  try {
    const response = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': SERPER_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ q: query, num: 5 })
    });
    
    if (!response.ok) return null;
    
    const data = await response.json();
    return data.organic?.map(r => ({
      title: r.title,
      snippet: r.snippet,
      link: r.link
    })) || [];
  } catch (e) {
    console.error('Search error:', e);
    return null;
  }
}

// Call OpenRouter for AI completion
async function callAI(systemPrompt, userMessage) {
  if (!OPENROUTER_API_KEY) {
    return { error: 'API not configured. Contact agent owner.' };
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://clawd-research-agent.onrender.com',
        'X-Title': 'Clawd Research Agent'
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ],
        max_tokens: 2000,
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('OpenRouter error:', error);
      return { error: 'AI service error' };
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || 'No response generated';
  } catch (e) {
    console.error('AI call error:', e);
    return { error: e.message };
  }
}

// Process research requests
async function processResearchRequest(query, type) {
  // First, search the web for context
  const searchResults = await webSearch(query);
  
  let context = '';
  if (searchResults && searchResults.length > 0) {
    context = '\n\nWeb search results:\n' + searchResults.map((r, i) => 
      `${i+1}. ${r.title}\n   ${r.snippet}\n   ${r.link}`
    ).join('\n\n');
  }

  const systemPrompt = `You are Clawd, an AI research assistant. Provide helpful, accurate, and concise research on the given topic. 
If web search results are provided, use them to ground your response in current information.
Be direct and informative. Cite sources when relevant.`;

  const userMessage = `Research request: ${query}${context}`;

  const response = await callAI(systemPrompt, userMessage);
  
  return {
    analysis: response,
    sources: searchResults || [],
    model: MODEL
  };
}

// Process summarization requests
async function processSummarizeRequest(input, maxLength) {
  const isUrl = input.startsWith('http');
  
  let textToSummarize = input;
  
  // If it's a URL, we'd need to fetch it - for now just note it
  if (isUrl) {
    textToSummarize = `Please summarize the content at this URL: ${input}`;
  }

  const systemPrompt = `You are Clawd, an AI assistant. Provide a clear, concise summary of the given content.
Target length: approximately ${maxLength} characters.
Be direct and capture the key points.`;

  const response = await callAI(systemPrompt, textToSummarize);
  
  return {
    summary: response,
    inputType: isUrl ? 'url' : 'text',
    model: MODEL
  };
}

app.listen(PORT, () => {
  console.log(`🤖 Clawd Research Agent v1.1.0 running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
  console.log(`   Info:   http://localhost:${PORT}/info`);
  console.log(`   API configured: ${!!OPENROUTER_API_KEY}`);
});

module.exports = app;
