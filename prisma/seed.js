import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const BUCKETS = ['PE-2', 'PE-3', 'PE-4'];

const ELECTIVES = {
  'PE-2': [
    { name: 'Predictive Analysis', context: 'Learn statistical techniques and machine learning for forecasting and prediction.' },
    { name: 'UI & UX', context: 'Design user interfaces and experiences for web and mobile applications.' },
    { name: 'Cloud Computing', context: 'Explore cloud platforms, virtualization, and distributed computing.' },
    { name: 'Cybersecurity', context: 'Protect systems, networks, and data from digital attacks.' },
    { name: 'Blockchain Technology', context: 'Understand distributed ledger technology and cryptocurrency systems.' },
    { name: 'IoT Development', context: 'Build and deploy Internet of Things solutions and devices.' },
    { name: 'Data Visualization', context: 'Create compelling visual representations of data and insights.' },
    { name: 'DevOps Practices', context: 'Master continuous integration, deployment, and infrastructure automation.' }
  ],
  'PE-3': [
    { name: 'App Development', context: 'Build mobile and web applications using modern frameworks.' },
    { name: 'Game Theory', context: 'Study mathematical models of strategic interaction and decision making.' },
    { name: 'Advanced Java', context: 'Deep dive into Java programming, frameworks, and enterprise applications.' },
    { name: 'Advance DSA', context: 'Master advanced data structures and algorithms for efficient problem solving.' },
    { name: 'Machine Learning', context: 'Implement and deploy machine learning models and algorithms.' },
    { name: 'Full Stack Development', context: 'Build complete applications from frontend to backend.' },
    { name: 'Software Architecture', context: 'Design scalable and maintainable software systems.' },
    { name: 'Distributed Systems', context: 'Understand and build systems that span multiple machines.' }
  ],
  'PE-4': [
    { name: 'AI', context: 'Introduction to artificial intelligence concepts and applications.' },
    { name: 'Data Mining', context: 'Techniques for extracting patterns and knowledge from large datasets.' },
    { name: 'Data Science', context: 'Comprehensive overview of data analysis, visualization, and machine learning.' },
    { name: 'Deep Learning', context: 'Neural networks and advanced AI techniques for complex problems.' },
    { name: 'Natural Language Processing', context: 'Process and understand human language with computers.' },
    { name: 'Computer Vision', context: 'Enable machines to interpret and understand visual information.' },
    { name: 'Reinforcement Learning', context: 'Train agents to make decisions through trial and error.' },
    { name: 'AI Ethics', context: 'Explore ethical considerations in artificial intelligence development.' }
  ]
};

const FIRST_NAMES = [
  'Yash', 'Krish', 'Aarav', 'Arjun', 'Dev', 'Ishaan', 'Karan', 'Rohan',
  'Siddharth', 'Vikram', 'Aditya', 'Aniket', 'Ayush', 'Dhruv', 'Gaurav',
  'Harsh', 'Jay', 'Kunal', 'Manish', 'Nikhil', 'Pranav', 'Rahul', 'Sahil',
  'Tanmay', 'Utkarsh', 'Varun', 'Yash', 'Zain', 'Aman', 'Bharat', 'Chirag',
  'Darshan', 'Eshan', 'Farhan', 'Gagan', 'Himanshu', 'Ishan', 'Jatin',
  'Kartik', 'Laksh', 'Mohit', 'Naman', 'Omkar', 'Parth', 'Quinn', 'Rishabh'
];

const LAST_NAMES = [
  'Sharma', 'Maheshwari', 'Patel', 'Kumar', 'Singh', 'Gupta', 'Verma',
  'Shah', 'Agarwal', 'Jain', 'Mehta', 'Reddy', 'Rao', 'Nair', 'Menon',
  'Iyer', 'Desai', 'Joshi', 'Malhotra', 'Kapoor', 'Chopra', 'Bansal',
  'Goyal', 'Arora', 'Saxena', 'Tiwari', 'Mishra', 'Yadav', 'Pandey',
  'Dubey', 'Dwivedi', 'Trivedi', 'Shukla', 'Bhatt', 'Chauhan', 'Rathore',
  'Solanki', 'Parmar', 'Thakur', 'Rajput', 'Khan', 'Ali', 'Hussain'
];

function getRandomElement(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function generateStudentName() {
  return `${getRandomElement(FIRST_NAMES)} ${getRandomElement(LAST_NAMES)}`;
}

function generatePhone() {
  return `9${Math.floor(Math.random() * 9000000000) + 1000000000}`;
}

async function main() {
  console.log('Starting seed...');

  // Clear existing data
  await prisma.enrollment.deleteMany();
  await prisma.student.deleteMany();
  await prisma.elective.deleteMany();

  // Hash password for students
  const hashedPassword = await bcrypt.hash('pass', 10);

  // Create electives for each bucket
  const electiveMap = {};
  for (const bucket of BUCKETS) {
    const electives = ELECTIVES[bucket];
    for (const elective of electives) {
      const created = await prisma.elective.create({
        data: {
          bucket,
          name: elective.name,
          context: elective.context,
          capacity: 100,
          remainingSeats: 100
        }
      });
      if (!electiveMap[bucket]) {
        electiveMap[bucket] = [];
      }
      electiveMap[bucket].push(created);
    }
  }

  console.log('Created electives');

  // Create students (regNo 101-150 = 50 students)
  const students = [];
  for (let i = 101; i <= 150; i++) {
    const student = await prisma.student.create({
      data: {
        regNo: i.toString(),
        name: generateStudentName(),
        phone: generatePhone(),
        password: hashedPassword
      }
    });
    students.push(student);
  }

  // Also create the original demo students if they don't exist
  const demoStudents = [
    { regNo: '101', name: 'Yash Sharma', phone: '9876543210' },
    { regNo: '102', name: 'Krish Maheshwari', phone: '9123456780' }
  ];

  for (const demo of demoStudents) {
    await prisma.student.upsert({
      where: { regNo: demo.regNo },
      update: {},
      create: {
        regNo: demo.regNo,
        name: demo.name,
        phone: demo.phone,
        password: hashedPassword
      }
    });
  }

  console.log('Created students');

  // Create random enrollments for some students
  const enrollmentsToCreate = [];
  for (let i = 0; i < students.length; i++) {
    const student = students[i];
    
    // Randomly assign electives (70% chance per bucket)
    for (const bucket of BUCKETS) {
      if (Math.random() < 0.7) {
        const availableElectives = electiveMap[bucket];
        const randomElective = getRandomElement(availableElectives);
        
        enrollmentsToCreate.push({
          studentId: student.id,
          electiveId: randomElective.id,
          bucket
        });
      }
    }
  }

  // Process enrollments and update remaining seats
  for (const enrollment of enrollmentsToCreate) {
    try {
      await prisma.$transaction(async (tx) => {
        // Check if enrollment already exists
        const existing = await tx.enrollment.findUnique({
          where: {
            studentId_bucket: {
              studentId: enrollment.studentId,
              bucket: enrollment.bucket
            }
          }
        });

        if (!existing) {
          // Check capacity
          const elective = await tx.elective.findUnique({
            where: { id: enrollment.electiveId }
          });

          if (elective && elective.remainingSeats > 0) {
            await tx.enrollment.create({
              data: enrollment
            });

            await tx.elective.update({
              where: { id: enrollment.electiveId },
              data: {
                remainingSeats: {
                  decrement: 1
                }
              }
            });
          }
        }
      });
    } catch (error) {
      // Skip if enrollment already exists or capacity full
      console.log(`Skipped enrollment for student ${enrollment.studentId} in ${enrollment.bucket}: ${error.message}`);
    }
  }

  console.log('Created enrollments');

  // Update demo students with specific enrollments
  const yash = await prisma.student.findUnique({ where: { regNo: '101' } });
  const krish = await prisma.student.findUnique({ where: { regNo: '102' } });

  if (yash) {
    // Yash: Predictive Analysis, App Development, AI
    const pe2 = await prisma.elective.findUnique({
      where: { bucket_name: { bucket: 'PE-2', name: 'Predictive Analysis' } }
    });
    const pe3 = await prisma.elective.findUnique({
      where: { bucket_name: { bucket: 'PE-3', name: 'App Development' } }
    });
    const pe4 = await prisma.elective.findUnique({
      where: { bucket_name: { bucket: 'PE-4', name: 'AI' } }
    });

    if (pe2 && pe3 && pe4) {
      await prisma.$transaction(async (tx) => {
        // Remove existing enrollments
        await tx.enrollment.deleteMany({
          where: { studentId: yash.id }
        });

        // Create new enrollments
        for (const elective of [pe2, pe3, pe4]) {
          await tx.enrollment.create({
            data: {
              studentId: yash.id,
              electiveId: elective.id,
              bucket: elective.bucket
            }
          });

          await tx.elective.update({
            where: { id: elective.id },
            data: {
              remainingSeats: {
                decrement: 1
              }
            }
          });
        }
      });
    }
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    console.error('Stack trace:', e.stack);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    console.log('Database connection closed');
  });

