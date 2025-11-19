import express from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../database/prisma.js';

const router = express.Router();

// Login endpoint
router.post('/login', async (req, res) => {
  try {
    const { regNo, password } = req.body;

    if (!regNo || !password) {
      return res.status(400).json({ error: 'Registration number and password are required' });
    }

    // Admin login
    if (regNo === 'admin' && password === 'admin') {
      return res.json({
        success: true,
        user: { regNo: 'admin', role: 'admin' },
        token: 'admin-token'
      });
    }

    // Student login
    const student = await prisma.student.findUnique({
      where: { regNo },
      include: {
        enrollments: {
          include: {
            elective: true
          }
        }
      }
    });

    if (!student) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // For demo purposes, accept plain password "pass"
    // In production, use bcrypt.compare(password, student.password)
    const isValidPassword = password === 'pass' || await bcrypt.compare(password, student.password);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Map enrollments to pe2, pe3, pe4
    const pe2 = student.enrollments.find(e => e.bucket === 'PE-2')?.elective?.name || '';
    const pe3 = student.enrollments.find(e => e.bucket === 'PE-3')?.elective?.name || '';
    const pe4 = student.enrollments.find(e => e.bucket === 'PE-4')?.elective?.name || '';

    res.json({
      success: true,
      user: {
        id: student.id,
        name: student.name,
        regNo: student.regNo,
        phone: student.phone,
        pe2,
        pe3,
        pe4,
        role: 'student'
      },
      token: `student-token-${student.id}`
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
