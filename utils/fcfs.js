import prisma from '../database/prisma.js';

const VALID_BUCKETS = ['PE-2', 'PE-3', 'PE-4'];

/**
 * Update student enrollment for a specific bucket with FCFS logic
 * @param {number} studentId - Student ID
 * @param {string} bucket - Bucket name (PE-2, PE-3, or PE-4)
 * @param {string} electiveName - Name of the elective to enroll in
 * @returns {Promise<{success: boolean, error?: string, enrollment?: any}>}
 */
export async function updateEnrollmentFCFS(studentId, bucket, electiveName) {
  // Validate bucket
  if (!VALID_BUCKETS.includes(bucket)) {
    return { success: false, error: `Invalid bucket: ${bucket}. Must be one of ${VALID_BUCKETS.join(', ')}` };
  }

  // If electiveName is empty, remove enrollment
  if (!electiveName || electiveName.trim() === '') {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.enrollment.findUnique({
        where: {
          studentId_bucket: {
            studentId,
            bucket
          }
        },
        include: { elective: true }
      });

      if (existing) {
        // Increment remaining seats
        await tx.elective.update({
          where: { id: existing.electiveId },
          data: {
            remainingSeats: {
              increment: 1
            }
          }
        });

        // Delete enrollment
        await tx.enrollment.delete({
          where: { id: existing.id }
        });
      }

      return { success: true, enrollment: null };
    });
  }

  // Find the elective
  const elective = await prisma.elective.findUnique({
    where: {
      bucket_name: {
        bucket,
        name: electiveName
      }
    }
  });

  if (!elective) {
    return { success: false, error: `Elective '${electiveName}' not found in ${bucket}` };
  }

  // Check if student already has this elective
  const existing = await prisma.enrollment.findUnique({
    where: {
      studentId_bucket: {
        studentId,
        bucket
      }
    },
    include: { elective: true }
  });

  // If same elective, do nothing (idempotent)
  if (existing && existing.electiveId === elective.id) {
    return { success: true, enrollment: existing, message: 'Already enrolled in this elective' };
  }

  // Perform FCFS transaction
  try {
    const result = await prisma.$transaction(async (tx) => {
      // If changing from another elective, increment old one
      if (existing) {
        await tx.elective.update({
          where: { id: existing.electiveId },
          data: {
            remainingSeats: {
              increment: 1
            }
          }
        });
      }

      // Check capacity for new elective
      const currentElective = await tx.elective.findUnique({
        where: { id: elective.id },
        select: { remainingSeats: true }
      });

      if (currentElective.remainingSeats <= 0) {
        throw new Error(`Elective '${electiveName}' in ${bucket} is full`);
      }

      // Decrement remaining seats
      await tx.elective.update({
        where: { id: elective.id },
        data: {
          remainingSeats: {
            decrement: 1
          }
        }
      });

      // Upsert enrollment
      const enrollment = await tx.enrollment.upsert({
        where: {
          studentId_bucket: {
            studentId,
            bucket
          }
        },
        update: {
          electiveId: elective.id
        },
        create: {
          studentId,
          electiveId: elective.id,
          bucket
        },
        include: {
          elective: true
        }
      });

      return enrollment;
    });

    return { success: true, enrollment: result };
  } catch (error) {
    if (error.message.includes('full')) {
      return { success: false, error: error.message };
    }
    throw error;
  }
}

/**
 * Update multiple enrollments for a student (PE-2, PE-3, PE-4)
 * @param {number} studentId - Student ID
 * @param {Object} electives - Object with pe2, pe3, pe4 properties
 * @returns {Promise<{success: boolean, error?: string, enrollments?: any[]}>}
 */
export async function updateStudentElectives(studentId, electives) {
  const results = [];
  const errors = [];

  for (const [key, value] of Object.entries(electives)) {
    if (key === 'pe2' || key === 'pe3' || key === 'pe4') {
      const bucket = key.toUpperCase().replace('PE', 'PE-');
      const result = await updateEnrollmentFCFS(studentId, bucket, value);
      
      if (!result.success) {
        errors.push(result.error);
      } else {
        results.push(result);
      }
    }
  }

  if (errors.length > 0) {
    return { success: false, error: errors.join('; ') };
  }

  return { success: true, enrollments: results };
}

