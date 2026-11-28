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
  const sucCode = String(req.params.sucCode || '').trim();
  if (!/^\d{10}$/.test(sucCode)) {
    return res.status(400).json({
      status: 'error',
      message: 'Please enter a valid 10-digit numeric Abhyas SUC code.'
    });
  }

  const headers = {
    'User-Agent': 'Mozilla/5.0',
    'Accept': 'application/json'
  };

  try {
    let studentData = null;

    // Primary source: studentreg/getbyid (contains name, suc, email, section_name/group)
    try {
      const regRes = await fetch(`https://analysis.aditya.ac.in/aep/api/studentreg/getbyid/${encodeURIComponent(sucCode)}`, {
        method: 'GET',
        headers
      });
      if (regRes.ok) {
        const regList = await regRes.json();
        if (Array.isArray(regList) && regList.length > 0 && regList[0]) {
          const rec = regList[0];
          const info = Array.isArray(rec.studentinfo) && rec.studentinfo[0] ? rec.studentinfo[0] : {};
          const name = String(info.student_name || rec.studentname || '').trim();
          const suc = String(info.student_no || rec.suc || sucCode).trim();
          const email = String(info.email || rec.studentemail || '').trim().toLowerCase();
          const group = String(info.section_name || info.section || info.course_name || '').trim();
          if (name || suc) {
            studentData = { sucCode: suc, name, email, group };
          }
        }
      }
    } catch (e) {}

    // Fallback source: touchstoneapi/milestones (contains studentname, suc, section)
    if (!studentData) {
      const msRes = await fetch(`https://touchstone.aditya.ac.in/degree/v23/touchstoneapi/milestones/${encodeURIComponent(sucCode)}`, {
        method: 'GET',
        headers
      });
      if (msRes.ok) {
        const msList = await msRes.json();
        if (Array.isArray(msList) && msList.length > 0 && msList[0]) {
          const rec = msList[0];
          const name = String(rec.studentname || '').trim();
          const suc = String(rec.suc || sucCode).trim();
          const group = String(rec.section || '').trim();
          if (name || suc) {
            studentData = { sucCode: suc, name, email: '', group };
          }
        }
      }
    }

    if (studentData) {
      return res.json({
        status: 'success',
        data: studentData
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

app.get('/exam', (req, res) => {
  res.sendFile(path.join(__dirname, 'exam.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`useas Courses server listening at http://${HOST}:${PORT}`);
});
