import express from 'express';
import prisma from '../database/prisma.js';
import { updateStudentElectives } from '../utils/fcfs.js';

const router = express.Router();

// Get all students
router.get('/students', async (req, res) => {
  try {
    const students = await prisma.student.findMany({
      include: {
        enrollments: {
          include: {
            elective: true
          }
        }
      },
      orderBy: {
        regNo: 'asc'
      }
    });

    // Map students to include pe2, pe3, pe4
    const mappedStudents = students.map(student => {
      const pe2 = student.enrollments.find(e => e.bucket === 'PE-2')?.elective?.name || '';
      const pe3 = student.enrollments.find(e => e.bucket === 'PE-3')?.elective?.name || '';
      const pe4 = student.enrollments.find(e => e.bucket === 'PE-4')?.elective?.name || '';

      const { password, enrollments, ...studentData } = student;
      return {
        ...studentData,
        pe2,
        pe3,
        pe4
      };
    });

    res.json(mappedStudents);
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single student
router.get('/students/:regNo', async (req, res) => {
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

    const pe2 = student.enrollments.find(e => e.bucket === 'PE-2')?.elective?.name || '';
    const pe3 = student.enrollments.find(e => e.bucket === 'PE-3')?.elective?.name || '';
    const pe4 = student.enrollments.find(e => e.bucket === 'PE-4')?.elective?.name || '';

    const { password, enrollments, ...studentData } = student;
    res.json({
      ...studentData,
      pe2,
      pe3,
      pe4
    });
  } catch (error) {
    console.error('Error fetching student:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update student
router.put('/students/:regNo', async (req, res) => {
  try {
    const { regNo } = req.params;
    const updates = req.body;

    const student = await prisma.student.findUnique({
      where: { regNo }
    });

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Separate elective updates from other fields
    const { pe2, pe3, pe4, ...otherUpdates } = updates;

    // Update non-elective fields
    const updateData = {};
    const allowedFields = ['name', 'phone'];
    Object.keys(otherUpdates).forEach(key => {
      if (allowedFields.includes(key)) {
        updateData[key] = otherUpdates[key];
      }
    });

    if (Object.keys(updateData).length > 0) {
      await prisma.student.update({
        where: { regNo },
        data: updateData
      });
    }

    // Handle elective updates with FCFS
    if (pe2 !== undefined || pe3 !== undefined || pe4 !== undefined) {
      const electiveUpdates = {};
      if (pe2 !== undefined) electiveUpdates.pe2 = pe2;
      if (pe3 !== undefined) electiveUpdates.pe3 = pe3;
      if (pe4 !== undefined) electiveUpdates.pe4 = pe4;

      const result = await updateStudentElectives(student.id, electiveUpdates);

      if (!result.success) {
        // Check if it's a capacity error
        if (result.error.includes('full')) {
          return res.status(409).json({ error: result.error });
        }
        return res.status(400).json({ error: result.error });
      }
    }

    // Fetch updated student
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
    console.error('Error updating student:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get electives data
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

export default router;
