
require("dotenv").config();

const express = require("express");
const { Pool } = require("pg");

const app = express();
const PORT = 3000;

const pool = new Pool({
    host: "127.0.0.1",
    port: 5433,
    user: "postgres",
    password: process.env.PG_PASSWORD,
    database: "edumanage"
});

// Middleware
app.use(express.json());
app.use(express.static(__dirname));

// Test API
app.get("/test", (req, res) => {
    res.send("TEST ROUTE WORKING");
});

// ==========================================
// 1. STUDENT MANAGEMENT API
// ==========================================

// GET - View all students
app.get("/api/students", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM students ORDER BY id"
        );

        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Unable to fetch students." });
    }
});

// POST - Add a student
app.post("/api/students", async (req, res) => {
    const { id, name, department, email } = req.body;

    if (!id || !name || !department || !email) {
        return res.status(400).json({
            message: "Please provide all student details."
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO students (id, name, department, email)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [id, name, department, email]
        );

        res.status(201).json({
            message: "Student added successfully!",
            student: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Student ID or email already exists."
            });
        }

        console.error(error);
        res.status(500).json({ message: "Unable to add student." });
    }
});

// PUT - Update student details
app.put("/api/students/:id", async (req, res) => {
    const studentId = req.params.id;
    const { name, department, email } = req.body;

    if (!name || !department || !email) {
        return res.status(400).json({
            message: "Please provide all student details."
        });
    }

    try {
        const result = await pool.query(
            `UPDATE students
             SET name = $1, department = $2, email = $3
             WHERE id = $4
             RETURNING *`,
            [name, department, email, studentId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        res.json({
            message: "Student updated successfully!",
            student: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Email already exists."
            });
        }

        console.error(error);
        res.status(500).json({ message: "Unable to update student." });
    }
});

// DELETE - Remove a student
app.delete("/api/students/:id", async (req, res) => {
    const studentId = req.params.id;

    try {
        const result = await pool.query(
            "DELETE FROM students WHERE id = $1 RETURNING *",
            [studentId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Student not found."
            });
        }

        res.json({
            message: "Student deleted successfully!",
            student: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Unable to delete student." });
    }
});


// ==========================================
// TEACHER MANAGEMENT API
// ==========================================

app.get("/api/teachers", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM teachers ORDER BY id"
        );

        res.json(result.rows);

    } catch (error) {
        console.error("Error fetching teachers:", error);
        res.status(500).json({ error: error.message });
    }
});

// POST - Add a teacher
app.post("/api/teachers", async (req, res) => {
    const { id, name, department, email } = req.body;

    if (!id || !name || !department || !email) {
        return res.status(400).json({
            message: "Please provide all teacher details."
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO teachers (id, name, department, email)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [id, name, department, email]
        );

        res.status(201).json({
            message: "Teacher added successfully!",
            teacher: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Teacher ID or email already exists."
            });
        }

        console.error(error);
        res.status(500).json({ message: "Unable to add teacher." });
    }
});

// PUT - Update teacher
app.put("/api/teachers/:id", async (req, res) => {
    const teacherId = req.params.id;
    const { name, department, email } = req.body;

    if (!name || !department || !email) {
        return res.status(400).json({
            message: "Please provide all teacher details."
        });
    }

    try {
        const result = await pool.query(
            `UPDATE teachers
             SET name = $1, department = $2, email = $3
             WHERE id = $4
             RETURNING *`,
            [name, department, email, teacherId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Teacher not found."
            });
        }

        res.json({
            message: "Teacher updated successfully!",
            teacher: result.rows[0]
        });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Teacher email already exists."
            });
        }

        console.error(error);
        res.status(500).json({ message: "Unable to update teacher." });
    }
});

// DELETE - Remove teacher
app.delete("/api/teachers/:id", async (req, res) => {
    const teacherId = req.params.id;

    try {
        const result = await pool.query(
            "DELETE FROM teachers WHERE id = $1 RETURNING *",
            [teacherId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Teacher not found."
            });
        }

        res.json({
            message: "Teacher deleted successfully!",
            teacher: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Unable to delete teacher." });
    }
});

// ==========================================
// CREATE ATTENDANCE TABLE
// ==========================================

pool.query(`
    CREATE TABLE IF NOT EXISTS attendance (
        id SERIAL PRIMARY KEY,
        student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
        student_name VARCHAR(100),
        department VARCHAR(50),
        date DATE NOT NULL,
        status VARCHAR(20) NOT NULL
    )
`)
.then(() => console.log("Attendance table created successfully!"))
.catch(error => console.log("Attendance table error:", error.message));
// ==========================================
// 3. ATTENDANCE MANAGEMENT API
// ==========================================

app.get("/api/attendance", async (req, res) => {
    console.log("ATTENDANCE GET ROUTE HIT");

    try {
        const result = await pool.query(`
            SELECT
                attendance.id,
                attendance.student_id AS "studentId",
                students.name AS "studentName",
                students.department,
                attendance.date,
                attendance.status
            FROM attendance
            JOIN students
            ON attendance.student_id = students.id
            ORDER BY attendance.date DESC
        `);

        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to fetch attendance."
        });
    }
});

// POST - Add Attendance
app.post("/api/attendance", async (req, res) => {
    const { studentId, date, status } = req.body;

    try {
        const result = await pool.query(
            `INSERT INTO attendance (student_id, date, status)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [studentId, date, status]
        );

        res.status(201).json({
            message: "Attendance marked successfully!",
            attendance: result.rows[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Unable to mark attendance." });
    }
});


// PUT - Update Attendance
app.put("/api/attendance/:id", async (req, res) => {
    const { studentId, date, status } = req.body;

    try {
        const result = await pool.query(
            `UPDATE attendance
             SET student_id = $1, date = $2, status = $3
             WHERE id = $4
             RETURNING *`,
            [studentId, date, status, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Attendance record not found."
            });
        }

        res.json({
            message: "Attendance updated successfully!",
            attendance: result.rows[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Unable to update attendance." });
    }
});


// DELETE - Delete Attendance
app.delete("/api/attendance/:id", async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM attendance WHERE id = $1 RETURNING *",
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Attendance record not found."
            });
        }

        res.json({
            message: "Attendance deleted successfully!"
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Unable to delete attendance." });
    }
});

// ==========================================
// EXAMINATION MANAGEMENT API
// ==========================================

// GET ALL EXAMINATIONS
app.get("/api/examinations", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id, name, subject, date,
             max_marks AS "maxMarks"
             FROM examinations
             ORDER BY date DESC`
        );

        res.json(result.rows);

    } catch (error) {
        console.error("Get examinations error:", error);
        res.status(500).json({
            message: "Unable to fetch examinations."
        });
    }
});


// POST - Add Examination
app.post("/api/examinations", async (req, res) => {
    const { id, name, subject, date, maxMarks } = req.body;

    if (!id || !name || !subject || !date || !maxMarks) {
        return res.status(400).json({
            message: "Please provide all examination details."
        });
    }

    try {
        const result = await pool.query(
            `INSERT INTO examinations
             (id, name, subject, date, max_marks)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, name, subject, date,
             max_marks AS "maxMarks"`,
            [id, name, subject, date, maxMarks]
        );

        res.status(201).json({
            message: "Examination added successfully!",
            examination: result.rows[0]
        });

    } catch (error) {
        console.error("Add examination error:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Examination ID already exists."
            });
        }

        res.status(500).json({
            message: "Unable to add examination."
        });
    }
});

// PUT - Update Examination
app.put("/api/examinations/:id", async (req, res) => {
    const { name, subject, date, maxMarks } = req.body;

    try {
        const result = await pool.query(
            `UPDATE examinations
             SET name = $1,
                 subject = $2,
                 date = $3,
                 max_marks = $4
             WHERE id = $5
             RETURNING id, name, subject, date,
             max_marks AS "maxMarks"`,
            [name, subject, date, maxMarks, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Examination not found."
            });
        }

        res.json({
            message: "Examination updated successfully!",
            examination: result.rows[0]
        });

    } catch (error) {
        console.error("Update examination error:", error);
        res.status(500).json({
            message: "Unable to update examination."
        });
    }
});

// DELETE - Delete Examination
app.delete("/api/examinations/:id", async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM examinations WHERE id = $1 RETURNING *",
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Examination not found."
            });
        }

        res.json({
            message: "Examination deleted successfully!",
            examination: result.rows[0]
        });

    } catch (error) {
        console.error("Delete examination error:", error);
        res.status(500).json({
            message: "Unable to delete examination."
        });
    }
});
// ==========================================
// CREATE STUDENT MARKS TABLE
// ==========================================

pool.query(`
    CREATE TABLE IF NOT EXISTS student_marks (
        id SERIAL PRIMARY KEY,
        student_id INTEGER NOT NULL
            REFERENCES students(id) ON DELETE CASCADE,
        exam_id VARCHAR(50) NOT NULL
            REFERENCES examinations(id) ON DELETE CASCADE,
        marks_obtained NUMERIC(10,2) NOT NULL,
        max_marks NUMERIC(10,2) NOT NULL,
        result VARCHAR(10) NOT NULL,
        UNIQUE (student_id, exam_id)
    )
`)
.then(() => console.log("Student Marks table created successfully!"))
.catch(error => console.log("Student Marks table error:", error.message));

// ==========================================
// CREATE FEES TABLE
// ==========================================

pool.query(`
    CREATE TABLE IF NOT EXISTS fees (
        id SERIAL PRIMARY KEY,
        student_id INTEGER NOT NULL
            REFERENCES students(id) ON DELETE CASCADE,
        amount NUMERIC(10,2) NOT NULL,
        date DATE NOT NULL,
        status VARCHAR(20) NOT NULL
            CHECK (status IN ('Paid', 'Pending'))
    )
`)
.then(() => console.log("Fees table created successfully!"))
.catch(error => console.log("Fees table error:", error.message));


// ==========================================
// 5. STUDENT MARKS MANAGEMENT API
// ==========================================

// GET - View all student marks
app.get("/api/marks", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                id,
                student_id AS "studentId",
                exam_id AS "examId",
                marks_obtained AS "marksObtained",
                max_marks AS "maxMarks",
                result
            FROM student_marks
            ORDER BY id
        `);

        res.json(result.rows);

    } catch (error) {
        console.error("Get marks error:", error);
        res.status(500).json({
            message: "Unable to fetch student marks."
        });
    }
});


// POST - Add student marks
app.post("/api/marks", async (req, res) => {
    const { studentId, examId, marksObtained } = req.body;

    try {
        const examResult = await pool.query(
            "SELECT max_marks FROM examinations WHERE id = $1",
            [examId]
        );

        if (examResult.rows.length === 0) {
            return res.status(404).json({
                message: "Examination not found."
            });
        }

        const maxMarks = Number(examResult.rows[0].max_marks);
        const marks = Number(marksObtained);

        if (
            !Number.isInteger(Number(studentId)) ||
            !Number.isFinite(marks) ||
            marks < 0 ||
            marks > maxMarks
        ) {
            return res.status(400).json({
                message: "Enter valid student ID and marks."
            });
        }

        const resultStatus =
            (marks / maxMarks) * 100 >= 40 ? "Pass" : "Fail";

        const result = await pool.query(`
            INSERT INTO student_marks
            (student_id, exam_id, marks_obtained, max_marks, result)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING
                id,
                student_id AS "studentId",
                exam_id AS "examId",
                marks_obtained AS "marksObtained",
                max_marks AS "maxMarks",
                result
        `, [studentId, examId, marks, maxMarks, resultStatus]);

        res.status(201).json({
            message: "Student marks added successfully!",
            marks: result.rows[0]
        });

    } catch (error) {
        console.error("Add marks error:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Marks already exist for this student and examination."
            });
        }

        if (error.code === "23503") {
            return res.status(404).json({
                message: "Student or examination not found."
            });
        }

        res.status(500).json({
            message: "Unable to add student marks."
        });
    }
});


// PUT - Update student marks
app.put("/api/marks/:id", async (req, res) => {
    const { studentId, examId, marksObtained } = req.body;

    try {
        const examResult = await pool.query(
            "SELECT max_marks FROM examinations WHERE id = $1",
            [examId]
        );

        if (examResult.rows.length === 0) {
            return res.status(404).json({
                message: "Examination not found."
            });
        }

        const maxMarks = Number(examResult.rows[0].max_marks);
        const marks = Number(marksObtained);

        if (
            !Number.isInteger(Number(studentId)) ||
            !Number.isFinite(marks) ||
            marks < 0 ||
            marks > maxMarks
        ) {
            return res.status(400).json({
                message: "Enter valid student ID and marks."
            });
        }

        const resultStatus =
            (marks / maxMarks) * 100 >= 40 ? "Pass" : "Fail";

        const result = await pool.query(`
            UPDATE student_marks
            SET student_id = $1,
                exam_id = $2,
                marks_obtained = $3,
                max_marks = $4,
                result = $5
            WHERE id = $6
            RETURNING
                id,
                student_id AS "studentId",
                exam_id AS "examId",
                marks_obtained AS "marksObtained",
                max_marks AS "maxMarks",
                result
        `, [studentId, examId, marks, maxMarks, resultStatus, req.params.id]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Marks record not found."
            });
        }

        res.json({
            message: "Student marks updated successfully!",
            marks: result.rows[0]
        });

    } catch (error) {
        console.error("Update marks error:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Marks already exist for this student and examination."
            });
        }

        if (error.code === "23503") {
            return res.status(404).json({
                message: "Student or examination not found."
            });
        }

        res.status(500).json({
            message: "Unable to update student marks."
        });
    }
});


// DELETE - Delete student marks
app.delete("/api/marks/:id", async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM student_marks WHERE id = $1 RETURNING *",
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Marks record not found."
            });
        }

        res.json({
            message: "Student marks deleted successfully!"
        });

    } catch (error) {
        console.error("Delete marks error:", error);
        res.status(500).json({
            message: "Unable to delete student marks."
        });
    }
});

 // ==========================================
// 6. FEE MANAGEMENT API
// ==========================================

// GET - Display all fee records
app.get("/api/fees", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                id,
                student_id AS "studentId",
                amount,
                TO_CHAR(date, 'YYYY-MM-DD') AS date,
                status
            FROM fees
            ORDER BY id
        `);

        res.json(result.rows);

    } catch (error) {
        console.error("Get fees error:", error);
        res.status(500).json({
            message: "Unable to fetch fee records."
        });
    }
});


// POST - Add fee record
app.post("/api/fees", async (req, res) => {
    const { studentId, amount, date, status } = req.body;

    try {
        if (
            !studentId ||
            !Number.isInteger(Number(studentId)) ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0 ||
            !date ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            !["Paid", "Pending"].includes(status)
        ) {
            return res.status(400).json({
                message: "Please enter valid fee details."
            });
        }

        const result = await pool.query(
            `INSERT INTO fees
             (student_id, amount, date, status)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [studentId, amount, date, status]
        );

        res.status(201).json({
            message: "Fee record added successfully!",
            fee: result.rows[0]
        });

    } catch (error) {
        console.error("Add fee error:", error);

        res.status(500).json({
            message: "Unable to add fee record."
        });
    }
});


// PUT - Update fee record
app.put("/api/fees/:id", async (req, res) => {
    const { studentId, amount, date, status } = req.body;

    try {
        if (
            !studentId ||
            !Number.isInteger(Number(studentId)) ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0 ||
            !date ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            !["Paid", "Pending"].includes(status)
        ) {
            return res.status(400).json({
                message: "Please enter valid fee details."
            });
        }

        const result = await pool.query(
            `UPDATE fees
             SET student_id = $1,
                 amount = $2,
                 date = $3,
                 status = $4
             WHERE id = $5
             RETURNING *`,
            [studentId, amount, date, status, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Fee record not found."
            });
        }

        res.json({
            message: "Fee record updated successfully!",
            fee: result.rows[0]
        });

    } catch (error) {
        console.error("Update fee error:", error);

        res.status(500).json({
            message: "Unable to update fee record."
        });
    }
});


// DELETE - Delete fee record
app.delete("/api/fees/:id", async (req, res) => {
    try {
        const result = await pool.query(
            "DELETE FROM fees WHERE id = $1 RETURNING *",
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Fee record not found."
            });
        }

        res.json({
            message: "Fee record deleted successfully!"
        });

    } catch (error) {
        console.error("Delete fee error:", error);

        res.status(500).json({
            message: "Unable to delete fee record."
        });
    }
});

// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, () => {
    console.log(`EduManage server running at http://localhost:${PORT}`);
});
