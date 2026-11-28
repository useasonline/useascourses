const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.get('/api/firebase-config', (req, res) => {
  const apiKey = process.env.FIREBASE_API_KEY || '';
  if (!apiKey) {
    return res.json({ configured: false });
  }

  return res.json({
    configured: true,
    config: {
      apiKey,
      authDomain: process.env.FIREBASE_AUTH_DOMAIN || '',
      databaseURL: process.env.FIREBASE_DATABASE_URL || '',
      projectId: process.env.FIREBASE_PROJECT_ID || '',
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
      appId: process.env.FIREBASE_APP_ID || '',
      measurementId: process.env.FIREBASE_MEASUREMENT_ID || ''
    }
  });
});

app.get('/api/abhyas/student/:sucCode', async (req, res) => {
  const rawInput = String(req.params.sucCode || '').trim();
  const digitsOnly = rawInput.replace(/\D/g, '');
  if (digitsOnly.length < 10) {
    return res.status(400).json({
      status: 'error',
      message: 'Please enter a valid 10-digit Abhyas SUC number.'
    });
  }
  const sucCode = digitsOnly.slice(-10);

  const headers = {
    'User-Agent': 'Mozilla/5.0',
    'Accept': 'application/json'
  };

  const fetchJsonWithTimeout = async (url) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal
      });
      if (!resp.ok) return null;
      return await resp.json();
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const [regPayload, msPayload] = await Promise.all([
      fetchJsonWithTimeout(`https://analysis.aditya.ac.in/aep/api/studentreg/getbyid/${encodeURIComponent(sucCode)}`),
      fetchJsonWithTimeout(`https://touchstone.aditya.ac.in/degree/v23/touchstoneapi/milestones/${encodeURIComponent(sucCode)}`)
    ]);

    let name = '';
    let suc = '';
    let email = '';
    let group = '';

    const regRec = Array.isArray(regPayload) ? regPayload[0] : (regPayload && typeof regPayload === 'object' ? regPayload : null);
    if (regRec) {
      const info = Array.isArray(regRec.studentinfo) && regRec.studentinfo[0] ? regRec.studentinfo[0] : {};
      name = String(info.student_name || regRec.studentname || regRec.student_name || regRec.name || '').trim();
      suc = String(info.student_no || regRec.suc || regRec.student_no || '').trim();
      email = String(info.email || regRec.studentemail || regRec.email || '').trim().toLowerCase();
      group = String(info.section_name || info.section || regRec.section_name || regRec.section || info.group || regRec.group || info.course_name || '').trim();
    }

    const msRec = Array.isArray(msPayload) ? msPayload[0] : (msPayload && typeof msPayload === 'object' ? msPayload : null);
    if (msRec) {
      if (!name) name = String(msRec.studentname || msRec.student_name || msRec.name || '').trim();
      if (!suc) suc = String(msRec.suc || msRec.student_no || '').trim();
      if (!email) email = String(msRec.studentemail || msRec.email || '').trim().toLowerCase();
      if (!group) group = String(msRec.section || msRec.section_name || msRec.group || '').trim();
    }

    if (name || suc || email || group) {
      return res.json({
        status: 'success',
        data: {
          name,
          sucCode: suc || sucCode,
          email,
          group
        }
      });
    }

    return res.status(404).json({
      status: 'error',
      message: `No student records found for SUC Code: ${sucCode}. Please check your code.`
    });
  } catch (err) {
    return res.status(502).json({
      status: 'error',
      message: 'Unable to reach student verification service right now. Please try again.'
    });
  }
});

app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

app.get('/admin/', (req, res) => {
  res.redirect('/admin');
});

app.get('/exam', (req, res) => {
  res.sendFile(path.join(__dirname, 'exam.html'));
});

app.get('/exam/', (req, res) => {
  res.redirect('/exam');
});

app.listen(PORT, HOST, () => {
  console.log(`useas Courses server listening at http://${HOST}:${PORT}`);
});
