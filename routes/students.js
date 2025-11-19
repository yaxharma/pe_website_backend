import express from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../database/prisma.js';
import { updateStudentElectives } from '../utils/fcfs.js';

const router = express.Router();

// Get student profile
router.get('/profile/:regNo', async (req, res) => {
  try {
    const { regNo } = req.params;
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
      return res.status(404).json({ error: 'Student not found' });
    }

    // Map enrollments to pe2, pe3, pe4
    const pe2 = student.enrollments.find(e => e.bucket === 'PE-2')?.elective?.name || '';
    const pe3 = student.enrollments.find(e => e.bucket === 'PE-3')?.elective?.name || '';
    const pe4 = student.enrollments.find(e => e.bucket === 'PE-4')?.elective?.name || '';

    // Remove password from response
    const { password, enrollments, ...studentData } = student;
    res.json({
      ...studentData,
      pe2,
      pe3,
      pe4
    });
  } catch (error) {
    console.error('Error fetching student profile:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get available electives
router.get('/electives', async (req, res) => {
  try {
    const electives = await prisma.elective.findMany({
      orderBy: [
        { bucket: 'asc' },
        { name: 'asc' }
      ]
    });

    // Group by bucket
    const grouped = {
      'PE-2': [],
      'PE-3': [],
      'PE-4': []
    };

    electives.forEach(elective => {
      grouped[elective.bucket].push({
        name: elective.name,
        context: elective.context,
        capacity: elective.capacity,
        remainingSeats: elective.remainingSeats
      });
    });

    res.json(grouped);
  } catch (error) {
    console.error('Error fetching electives:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update student electives
router.put('/electives/:regNo', async (req, res) => {
  try {
    const { regNo } = req.params;
    const { pe2, pe3, pe4 } = req.body;

    const student = await prisma.student.findUnique({
      where: { regNo }
    });

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Use FCFS helper to update enrollments
    const result = await updateStudentElectives(student.id, { pe2, pe3, pe4 });

    if (!result.success) {
      // Check if it's a capacity error
      if (result.error.includes('full')) {
        return res.status(409).json({ error: result.error });
      }
      return res.status(400).json({ error: result.error });
    }

    // Fetch updated student with enrollments
    const updatedStudent = await prisma.student.findUnique({
      where: { regNo },
      include: {
        enrollments: {
          include: {
            elective: true
          }
        }
      }
    });

    const updatedPe2 = updatedStudent.enrollments.find(e => e.bucket === 'PE-2')?.elective?.name || '';
    const updatedPe3 = updatedStudent.enrollments.find(e => e.bucket === 'PE-3')?.elective?.name || '';
    const updatedPe4 = updatedStudent.enrollments.find(e => e.bucket === 'PE-4')?.elective?.name || '';

    const { password, enrollments, ...studentData } = updatedStudent;

    res.json({
      success: true,
      student: {
        ...studentData,
        pe2: updatedPe2,
        pe3: updatedPe3,
        pe4: updatedPe4
      }
    });
  } catch (error) {
    console.error('Error updating electives:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Change password
router.put('/password/:regNo', async (req, res) => {
  try {
    const { regNo } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }

    const student = await prisma.student.findUnique({
      where: { regNo }
    });

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.student.update({
      where: { regNo },
      data: { password: hashedPassword }
    });

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
