// ==========================================
// EDUMANAGE - STUDENT MANAGEMENT SYSTEM
// ==========================================


// ==========================================
// COMMON HELPER FUNCTIONS
// ==========================================

function loadData(key, defaultValue = []) {
    try {
        const savedData = JSON.parse(localStorage.getItem(key));
        return Array.isArray(savedData) ? savedData : defaultValue;
    } catch (error) {
        return defaultValue;
    }
}

function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (character) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[character];
    });
}

function addActionButtons(row, editFunction, deleteFunction) {
    const actionCell = document.createElement("td");

    const editButton = document.createElement("button");
    editButton.textContent = "Edit";
    editButton.type = "button";
    editButton.addEventListener("click", editFunction);

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.type = "button";
    deleteButton.addEventListener("click", deleteFunction);

    actionCell.append(editButton, deleteButton);
    row.appendChild(actionCell);
}

function setSubmitButton(form, text) {
    const button = form.querySelector('button[type="submit"]');
    if (button) button.textContent = text;
}


// ==========================================
// RECENT ACTIVITY MANAGEMENT
// ==========================================

const activityList = document.getElementById("activityList");

let activities = loadData("eduManageActivities");

function addActivity(message) {
    activities.unshift({
        message: message,
        date: new Date().toLocaleString()
    });

    activities = activities.slice(0, 10);

    saveData("eduManageActivities", activities);
    displayActivities();
}

function displayActivities() {
    if (!activityList) return;

    activityList.innerHTML = "";

    if (activities.length === 0) {
        activityList.innerHTML = "<li>No recent activities yet.</li>";
        return;
    }

    activities.forEach(activity => {
        const li = document.createElement("li");

        const message = document.createElement("span");
        message.textContent = activity.message;

        const date = document.createElement("small");
        date.textContent = activity.date;

        li.append(message, date);
        activityList.appendChild(li);
    });
}


// ==========================================
// 1. STUDENT MANAGEMENT - NODE.JS API
// ==========================================

const studentForm = document.getElementById("studentForm");
const studentTableBody = document.getElementById("studentTableBody");
const totalStudents = document.getElementById("totalStudents");
const searchStudent = document.getElementById("searchStudent");

const API_URL = "/api/students";

let students = [];
let editingStudentId = null;


// GET - LOAD STUDENTS FROM BACKEND

async function loadStudents() {
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Unable to load students");
        }

        students = await response.json();
        displayStudents(searchStudent.value);

    } catch (error) {
        console.error(error);
        alert("Unable to connect to student backend.");
    }
}


// DISPLAY STUDENTS

function displayStudents(searchText = "") {
    studentTableBody.innerHTML = "";

    const filteredStudents = students.filter(student =>
        String(student.id).toLowerCase().includes(searchText.toLowerCase()) ||
        student.name.toLowerCase().includes(searchText.toLowerCase())
    );

    filteredStudents.forEach(student => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(student.id)}</td>
            <td>${escapeHTML(student.name)}</td>
            <td>${escapeHTML(student.department)}</td>
            <td>${escapeHTML(student.email)}</td>
        `;

        addActionButtons(
            row,
            function () {
                document.getElementById("studentId").value = student.id;
                document.getElementById("studentId").readOnly = true;
                document.getElementById("studentName").value = student.name;
                document.getElementById("department").value = student.department;
                document.getElementById("email").value = student.email;

                editingStudentId = student.id;
                setSubmitButton(studentForm, "Update Student");
            },

            async function () {
                if (!confirm("Are you sure you want to delete this student?")) {
                    return;
                }

                try {
                    const response = await fetch(
                        `${API_URL}/${encodeURIComponent(student.id)}`,
                        { method: "DELETE" }
                    );

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(result.message);
                    }

                    addActivity("Deleted student: " + student.name);

                    await loadStudents();
                    updateAttendanceSummary();
                    updateFeeSummary();

                    alert("Student deleted successfully!");

                } catch (error) {
                    alert(error.message || "Unable to delete student.");
                }
            }
        );

        studentTableBody.appendChild(row);
    });

    totalStudents.textContent = students.length;
}


// ADD AND UPDATE STUDENT

studentForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const studentId = document.getElementById("studentId").value.trim();
    const studentName = document.getElementById("studentName").value.trim();
    const department = document.getElementById("department").value.trim();
    const email = document.getElementById("email").value.trim();

    const studentRecord = {
        id: studentId,
        name: studentName,
        department: department,
        email: email
    };

    try {
        const isEditing = editingStudentId !== null;

        const response = await fetch(
            isEditing
                ? `${API_URL}/${encodeURIComponent(editingStudentId)}`
                : API_URL,
            {
                method: isEditing ? "PUT" : "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(
                    isEditing
                        ? { name: studentName, department, email }
                        : studentRecord
                )
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Student operation failed.");
        }

        if (isEditing) {
            addActivity("Updated student: " + studentName);
            alert("Student updated successfully!");
        } else {
            addActivity("Added student: " + studentName);
            alert("Student added successfully!");
        }

        editingStudentId = null;
        setSubmitButton(studentForm, "Add Student");
        document.getElementById("studentId").readOnly = false;
        studentForm.reset();

        await loadStudents();

    } catch (error) {
        alert(error.message || "Unable to save student.");
    }
});


// SEARCH STUDENTS

searchStudent.addEventListener("input", function () {
    displayStudents(this.value);
});


// LOAD STUDENTS WHEN PAGE STARTS

loadStudents();


// ==========================================
// 2. TEACHER MANAGEMENT - POSTGRESQL
// ==========================================

const teacherForm = document.getElementById("teacherForm");
const teacherTableBody = document.getElementById("teacherTableBody");
const totalTeachers = document.getElementById("totalTeachers");

const TEACHER_API_URL = "/api/teachers";

let teachers = [];
let editingTeacherId = null;


// GET - Load teachers from PostgreSQL
async function loadTeachers() {
    try {
        const response = await fetch(TEACHER_API_URL);

        if (!response.ok) {
            throw new Error("Unable to fetch teachers.");
        }

        teachers = await response.json();

        displayTeachers();

    } catch (error) {
        console.error("Teacher loading error:", error);
        alert("Unable to load teachers from database.");
    }
}


// DISPLAY - Show teachers
function displayTeachers() {
    teacherTableBody.innerHTML = "";

    teachers.forEach((teacher) => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(teacher.id)}</td>
            <td>${escapeHTML(teacher.name)}</td>
            <td>${escapeHTML(teacher.department)}</td>
            <td>${escapeHTML(teacher.email)}</td>
        `;

        addActionButtons(
            row,

            // EDIT TEACHER
            function () {
                document.getElementById("teacherId").value = teacher.id;
                document.getElementById("teacherId").readOnly = true;
                document.getElementById("teacherName").value = teacher.name;
                document.getElementById("teacherDepartment").value = teacher.department;
                document.getElementById("teacherEmail").value = teacher.email;

                editingTeacherId = teacher.id;

                setSubmitButton(teacherForm, "Update Teacher");
            },

            // DELETE TEACHER
            async function () {
                if (!confirm("Delete this teacher?")) return;

                try {
                    const response = await fetch(
                        `${TEACHER_API_URL}/${teacher.id}`,
                        {
                            method: "DELETE"
                        }
                    );

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(result.message);
                    }

                    addActivity(
                        "Deleted teacher: " +
                        teacher.name + " (" + teacher.id + ")"
                    );

                    if (String(editingTeacherId) === String(teacher.id)) {
                        editingTeacherId = null;
                        document.getElementById("teacherId").readOnly = false;
                        teacherForm.reset();
                        setSubmitButton(teacherForm, "Add Teacher");
                    }

                    alert("Teacher deleted successfully!");

                    await loadTeachers();

                } catch (error) {
                    console.error(error);
                    alert(error.message || "Unable to delete teacher.");
                }
            }
        );

        teacherTableBody.appendChild(row);
    });

    totalTeachers.textContent = teachers.length;
}


// ADD / UPDATE TEACHER
teacherForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const teacherId = document.getElementById("teacherId").value.trim();
    const teacherName = document.getElementById("teacherName").value.trim();
    const teacherDepartment = document.getElementById("teacherDepartment").value.trim();
    const teacherEmail = document.getElementById("teacherEmail").value.trim();

    const teacherRecord = {
        id: teacherId,
        name: teacherName,
        department: teacherDepartment,
        email: teacherEmail
    };

    try {
        let response;

        if (editingTeacherId !== null) {

            // UPDATE TEACHER
            response = await fetch(
                `${TEACHER_API_URL}/${editingTeacherId}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(teacherRecord)
                }
            );

        } else {

            // ADD TEACHER
            response = await fetch(
                TEACHER_API_URL,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(teacherRecord)
                }
            );
        }

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        if (editingTeacherId !== null) {
            addActivity(
                "Updated teacher: " + teacherName + " (" + teacherId + ")"
            );

            alert("Teacher updated successfully!");

        } else {
            addActivity(
                "Added teacher: " + teacherName + " (" + teacherId + ")"
            );

            alert("Teacher added successfully!");
        }

        editingTeacherId = null;
        document.getElementById("teacherId").readOnly = false;

        teacherForm.reset();

        setSubmitButton(teacherForm, "Add Teacher");

        await loadTeachers();

    } catch (error) {
        console.error(error);
        alert(error.message || "Unable to save teacher.");
    }
});
// ==========================================
// 3. ATTENDANCE MANAGEMENT - POSTGRESQL
// ==========================================

const attendanceForm = document.getElementById("attendanceForm");
const attendanceTableBody = document.getElementById("attendanceTableBody");

const ATTENDANCE_API_URL = "/api/attendance";

let attendanceRecords = [];
let editingAttendanceId = null;


// LOAD ATTENDANCE

async function loadAttendance() {
    try {
        const response = await fetch(ATTENDANCE_API_URL);

        if (!response.ok) {
            throw new Error("Unable to load attendance.");
        }

        attendanceRecords = await response.json();
        displayAttendance();

    } catch (error) {
        console.error("Attendance error:", error);
        alert("Unable to load attendance from database.");
    }
}


// DISPLAY ATTENDANCE

function displayAttendance() {
    attendanceTableBody.innerHTML = "";

    attendanceRecords.forEach(record => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(record.studentId)}</td>
            <td>${escapeHTML(String(record.date).slice(0, 10))}</td>
            <td>${escapeHTML(record.status)}</td>
        `;

        addActionButtons(
            row,

            // EDIT
            function () {
                document.getElementById("attendanceStudentId").value = record.studentId;
                document.getElementById("attendanceDate").value = String(record.date).slice(0, 10);
                document.getElementById("attendanceStatus").value = record.status;

                editingAttendanceId = record.id;
                setSubmitButton(attendanceForm, "Update Attendance");
            },

            // DELETE
            async function () {
                if (!confirm("Delete this attendance record?")) return;

                try {
                    const response = await fetch(
                        `${ATTENDANCE_API_URL}/${record.id}`,
                        { method: "DELETE" }
                    );

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(result.message);
                    }

                    addActivity("Deleted attendance: Student " + record.studentId);

                    if (editingAttendanceId === record.id) {
                        editingAttendanceId = null;
                        attendanceForm.reset();
                        setSubmitButton(attendanceForm, "Mark Attendance");
                    }

                    await loadAttendance();

                    alert("Attendance deleted successfully!");

                } catch (error) {
                    console.error(error);
                    alert(error.message || "Unable to delete attendance.");
                }
            }
        );

        attendanceTableBody.appendChild(row);
    });

    updateAttendanceSummary();
}


// ADD / UPDATE ATTENDANCE

attendanceForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const studentId = document.getElementById("attendanceStudentId").value.trim();
    const date = document.getElementById("attendanceDate").value;
    const status = document.getElementById("attendanceStatus").value;

    const studentExists = students.some(
        student => String(student.id) === studentId
    );

    if (!studentExists) {
        alert("Please enter an existing Student ID!");
        return;
    }

    const duplicate = attendanceRecords.some(record =>
        String(record.studentId) === studentId &&
        String(record.date).slice(0, 10) === date &&
        record.id !== editingAttendanceId
    );

    if (duplicate) {
        alert("Attendance is already marked for this student on this date!");
        return;
    }

    const attendanceRecord = {
        studentId: studentId,
        date: date,
        status: status
    };

    try {
        const isEditing = editingAttendanceId !== null;

        const response = await fetch(
            isEditing
                ? `${ATTENDANCE_API_URL}/${editingAttendanceId}`
                : ATTENDANCE_API_URL,
            {
                method: isEditing ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(attendanceRecord)
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Attendance operation failed.");
        }

        addActivity(
            (isEditing ? "Updated" : "Marked") +
            " attendance: Student " + studentId + " - " + status
        );

        alert(
            isEditing
                ? "Attendance updated successfully!"
                : "Attendance marked successfully!"
        );

        editingAttendanceId = null;
        attendanceForm.reset();
        setSubmitButton(attendanceForm, "Mark Attendance");

        await loadAttendance();

    } catch (error) {
        console.error(error);
        alert(error.message || "Unable to save attendance.");
    }
});


// LOAD ATTENDANCE WHEN PAGE STARTS

loadAttendance();

 // ==========================================
// 4. EXAMINATION MANAGEMENT - POSTGRESQL
// ==========================================

const examForm = document.getElementById("examForm");
const examTableBody = document.getElementById("examTableBody");

const EXAM_API_URL = "/api/examinations";

let examinations = [];
let editingExamId = null;


// LOAD EXAMINATIONS FROM DATABASE

async function loadExaminations() {
    try {
        const response = await fetch(EXAM_API_URL);

        if (!response.ok) {
            throw new Error("Unable to load examinations.");
        }

        examinations = await response.json();

        displayExaminations();

    } catch (error) {
        console.error("Examination loading error:", error);
        alert("Unable to load examinations from database.");
    }
}


// CONVERT DATABASE DATE TO LOCAL DATE

function formatExamDate(date) {
    const d = new Date(date);

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// DISPLAY EXAMINATIONS

function displayExaminations() {

    examTableBody.innerHTML = "";

    examinations.forEach(exam => {

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(exam.id)}</td>
            <td>${escapeHTML(exam.name)}</td>
            <td>${escapeHTML(exam.subject)}</td>
            <td>${escapeHTML(formatExamDate(exam.date))}</td>
            <td>${escapeHTML(exam.maxMarks)}</td>
        `;

        addActionButtons(
            row,

            // EDIT EXAMINATION

            function () {

                document.getElementById("examId").value = exam.id;
                document.getElementById("examId").readOnly = true;
                document.getElementById("examName").value = exam.name;
                document.getElementById("examSubject").value = exam.subject;
                document.getElementById("examDate").value =
                    formatExamDate(exam.date);

                document.getElementById("maxMarks").value = exam.maxMarks;

                editingExamId = exam.id;

                setSubmitButton(examForm, "Update Exam");
            },

            // DELETE EXAMINATION

            async function () {

                if (!confirm("Delete this examination?")) return;

                try {

                    const response = await fetch(
                        `${EXAM_API_URL}/${encodeURIComponent(exam.id)}`,
                        { method: "DELETE" }
                    );

                    const result = await response.json();

                    if (!response.ok) {
                        throw new Error(
                            result.message || "Unable to delete examination."
                        );
                    }

                    addActivity(
                        "Deleted examination: " +
                        exam.name + " (" + exam.id + ")"
                    );

                    if (editingExamId === exam.id) {

                        editingExamId = null;
                        document.getElementById("examId").readOnly = false;
                        examForm.reset();

                        setSubmitButton(
                            examForm,
                            "Add Examination"
                        );
                    }

                    await loadExaminations();

                    alert("Examination deleted successfully!");

                } catch (error) {

                    console.error("Delete examination error:", error);

                    alert(
                        error.message ||
                        "Unable to delete examination."
                    );
                }
            }
        );

        examTableBody.appendChild(row);
    });
}


// ADD / UPDATE EXAMINATION

examForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const examId =
        document.getElementById("examId").value.trim();

    const examName =
        document.getElementById("examName").value.trim();

    const examSubject =
        document.getElementById("examSubject").value.trim();

    const examDate =
        document.getElementById("examDate").value;

    const maxMarks =
        Number(document.getElementById("maxMarks").value);


    if (!examId || !examName || !examSubject || !examDate) {

        alert("Please fill all examination details!");

        return;
    }

    if (!Number.isFinite(maxMarks) || maxMarks <= 0) {

        alert("Enter valid maximum marks!");

        return;
    }


    const duplicate = examinations.some(exam =>
        String(exam.id) === examId &&
        String(exam.id) !== String(editingExamId)
    );

    if (duplicate) {

        alert("Examination ID already exists!");

        return;
    }


    const examRecord = {
        id: examId,
        name: examName,
        subject: examSubject,
        date: examDate,
        maxMarks: maxMarks
    };


    try {

        const isEditing = editingExamId !== null;

        const response = await fetch(

            isEditing
                ? `${EXAM_API_URL}/${encodeURIComponent(editingExamId)}`
                : EXAM_API_URL,

            {
                method: isEditing ? "PUT" : "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(examRecord)
            }
        );


        const result = await response.json();

        if (!response.ok) {

            throw new Error(
                result.message || "Examination operation failed."
            );
        }


        addActivity(
            (isEditing ? "Updated" : "Added") +
            " examination: " +
            examName + " (" + examId + ")"
        );


        editingExamId = null;

        examForm.reset();

        setSubmitButton(
            examForm,
            "Add Examination"
        );


        await loadExaminations();


        alert(
            isEditing
                ? "Examination updated successfully!"
                : "Examination added successfully!"
        );


    } catch (error) {

        console.error("Examination save error:", error);

        alert(
            error.message ||
            "Unable to save examination."
        );
    }

});


// LOAD DATABASE RECORDS WHEN PAGE STARTS

loadExaminations();

// ==========================================
// 5. STUDENT MARKS AND RESULTS
// ==========================================

const marksForm = document.getElementById("marksForm");
const marksTableBody = document.getElementById("marksTableBody");

let studentMarks = [];
let editingMarksId = null;


// ==========================================
// LOAD STUDENT MARKS FROM POSTGRESQL
// ==========================================

async function loadStudentMarks() {
    try {
        const response = await fetch("/api/marks");

        if (!response.ok) {
            throw new Error("Unable to load student marks");
        }

        studentMarks = await response.json();
        displayStudentMarks();

    } catch (error) {
        console.error("Load student marks error:", error);
        alert("Unable to load student marks!");
    }
}


// ==========================================
// DISPLAY STUDENT MARKS
// ==========================================

function displayStudentMarks() {
    marksTableBody.innerHTML = "";

    studentMarks.forEach((record) => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(record.studentId)}</td>
            <td>${escapeHTML(record.examId)}</td>
            <td>${escapeHTML(record.marksObtained)}</td>
            <td>${escapeHTML(record.maxMarks)}</td>
            <td>${escapeHTML(record.result)}</td>
        `;

        addActionButtons(
            row,

            // EDIT MARKS
            function () {
                document.getElementById("marksStudentId").value =
                    record.studentId;

                document.getElementById("marksExamId").value =
                    record.examId;

                document.getElementById("marksObtained").value =
                    record.marksObtained;

                editingMarksId = record.id;

                setSubmitButton(marksForm, "Update Marks");
            },

            // DELETE MARKS
            async function () {
                if (!confirm("Delete this marks record?")) return;

                try {
                    const response = await fetch(
                        `/api/marks/${record.id}`,
                        { method: "DELETE" }
                    );

                    const data = await response.json();

                    if (!response.ok) {
                        throw new Error(data.message || "Delete failed");
                    }

                    addActivity(
                        "Deleted marks: Student " +
                        record.studentId + " - " +
                        record.marksObtained
                    );

                    if (editingMarksId === record.id) {
                        editingMarksId = null;
                        marksForm.reset();
                        setSubmitButton(marksForm, "Submit Marks");
                    }

                    await loadStudentMarks();

                    alert("Student marks deleted successfully!");

                } catch (error) {
                    console.error("Delete marks error:", error);
                    alert(error.message);
                }
            }
        );

        marksTableBody.appendChild(row);
    });
}


// ==========================================
// ADD AND UPDATE STUDENT MARKS
// ==========================================

marksForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const studentId =
        document.getElementById("marksStudentId").value.trim();

    const examId =
        document.getElementById("marksExamId").value.trim();

    const marksObtained = Number(
        document.getElementById("marksObtained").value
    );

    const studentExists = students.some(
        student => String(student.id) === studentId
    );

    if (!studentExists) {
        alert("Student ID does not exist!");
        return;
    }

    const exam = examinations.find(
        exam => String(exam.id) === examId
    );

    if (!exam) {
        alert("Examination ID does not exist!");
        return;
    }

    if (
        !Number.isFinite(marksObtained) ||
        marksObtained < 0 ||
        marksObtained > Number(exam.maxMarks)
    ) {
        alert("Enter valid marks within the maximum marks!");
        return;
    }

    const duplicate = studentMarks.some(record =>
        String(record.studentId) === studentId &&
        String(record.examId) === examId &&
        record.id !== editingMarksId
    );

    if (duplicate) {
        alert("Marks are already entered for this student and examination!");
        return;
    }

    const marksData = {
        studentId: studentId,
        examId: examId,
        marksObtained: marksObtained
    };

    try {
        let response;

        if (editingMarksId !== null) {
            response = await fetch(
                `/api/marks/${editingMarksId}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(marksData)
                }
            );

        } else {
            response = await fetch("/api/marks", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(marksData)
            });
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to save marks");
        }

        if (editingMarksId !== null) {
            addActivity(
                "Updated marks: Student " + studentId +
                " - " + marksObtained + "/" + exam.maxMarks
            );

            alert("Marks updated successfully!");

        } else {
            addActivity(
                "Added marks: Student " + studentId +
                " - " + marksObtained + "/" + exam.maxMarks
            );

            alert("Student marks submitted successfully!");
        }

        editingMarksId = null;

        setSubmitButton(marksForm, "Submit Marks");

        marksForm.reset();

        await loadStudentMarks();

    } catch (error) {
        console.error("Save marks error:", error);
        alert(error.message);
    }
});


// LOAD MARKS WHEN PAGE OPENS
loadStudentMarks();



// ==========================================
// 6. FEE MANAGEMENT
// ==========================================

const feeForm = document.getElementById("feeForm");
const feeTableBody = document.getElementById("feeTableBody");

const totalPaidFees = document.getElementById("totalPaidFees");
const totalPendingFees = document.getElementById("totalPendingFees");

let feeRecords = [];
let editingFeeId = null;


// ==========================================
// LOAD FEE RECORDS FROM POSTGRESQL
// ==========================================

async function loadFeeRecords() {
    try {
        const response = await fetch("/api/fees");

        if (!response.ok) {
            throw new Error("Unable to load fee records.");
        }

        feeRecords = await response.json();

        displayFeeRecords();

    } catch (error) {
        console.error("Load fees error:", error);
        alert(error.message);
    }
}


// ==========================================
// DISPLAY FEE RECORDS
// ==========================================

function displayFeeRecords() {
    feeTableBody.innerHTML = "";

    feeRecords.forEach(record => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(record.studentId)}</td>
            <td>${escapeHTML(record.amount)}</td>
            <td>${escapeHTML(record.date)}</td>
            <td>${escapeHTML(record.status)}</td>
        `;

        addActionButtons(
            row,

            function () {
                editFee(record.id);
            },

            function () {
                deleteFee(record.id);
            }
        );

        feeTableBody.appendChild(row);
    });

    updateFeeSummary();
}


// ==========================================
// EDIT FEE
// ==========================================

function editFee(id) {
    const record = feeRecords.find(
        fee => fee.id === id
    );

    if (!record) return;

    document.getElementById("feeStudentId").value =
        record.studentId;

    document.getElementById("feeAmount").value =
        record.amount;

    document.getElementById("feeDate").value =
        record.date;

    document.getElementById("feeStatus").value =
        record.status;

    editingFeeId = record.id;

    setSubmitButton(feeForm, "Update Fee");
}


// ==========================================
// DELETE FEE
// ==========================================

async function deleteFee(id) {
    if (!confirm("Are you sure you want to delete this fee record?")) {
        return;
    }

    const record = feeRecords.find(
        fee => fee.id === id
    );

    if (!record) return;

    try {
        const response = await fetch(
            `/api/fees/${id}`,
            { method: "DELETE" }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Delete failed.");
        }

        addActivity(
            "Deleted fee: Student " + record.studentId +
            " - ₹" + record.amount +
            " (" + record.status + ")"
        );

        if (editingFeeId === id) {
            editingFeeId = null;
            feeForm.reset();
            setSubmitButton(feeForm, "Save Fee Record");
        }

        await loadFeeRecords();

        alert("Fee record deleted successfully!");

    } catch (error) {
        console.error("Delete fee error:", error);
        alert(error.message);
    }
}


// ==========================================
// ADD AND UPDATE FEE
// ==========================================

feeForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const studentId =
        document.getElementById("feeStudentId").value.trim();

    const amount =
        Number(document.getElementById("feeAmount").value);

    const date =
        document.getElementById("feeDate").value;

    const status =
        document.getElementById("feeStatus").value;

    const studentExists = students.some(
        student => String(student.id) === studentId
    );

    if (!studentExists) {
        alert("Please enter an existing Student ID!");
        return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid fee amount!");
        return;
    }

    if (!date || !["Paid", "Pending"].includes(status)) {
        alert("Enter valid fee details!");
        return;
    }

    const feeData = {
        studentId: studentId,
        amount: amount,
        date: date,
        status: status
    };

    try {
        let response;

        if (editingFeeId !== null) {
            response = await fetch(
                `/api/fees/${editingFeeId}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(feeData)
                }
            );

        } else {
            response = await fetch("/api/fees", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(feeData)
            });
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to save fee.");
        }

        if (editingFeeId !== null) {
            addActivity(
                "Updated fee: Student " + studentId +
                " - ₹" + amount + " (" + status + ")"
            );

            alert("Fee record updated successfully!");

        } else {
            addActivity(
                "Added fee: Student " + studentId +
                " - ₹" + amount + " (" + status + ")"
            );

            alert("Fee record added successfully!");
        }

        editingFeeId = null;

        setSubmitButton(feeForm, "Save Fee Record");

        feeForm.reset();

        await loadFeeRecords();

    } catch (error) {
        console.error("Save fee error:", error);
        alert(error.message);
    }
});


// ==========================================
// UPDATE FEE DASHBOARD SUMMARY
// ==========================================

function updateFeeSummary() {
    const paid = feeRecords
        .filter(record => record.status === "Paid")
        .reduce(
            (total, record) => total + Number(record.amount),
            0
        );

    const pending = feeRecords
        .filter(record => record.status === "Pending")
        .reduce(
            (total, record) => total + Number(record.amount),
            0
        );

    totalPaidFees.textContent =
        "₹" + paid.toLocaleString("en-IN");

    totalPendingFees.textContent =
        "₹" + pending.toLocaleString("en-IN");
}


// ==========================================
// 7. ATTENDANCE DASHBOARD SUMMARY
// ==========================================

function updateAttendanceSummary() {
    const presentCount = attendanceRecords.filter(
        record => record.status === "Present"
    ).length;

    const absentCount = attendanceRecords.filter(
        record => record.status === "Absent"
    ).length;

    document.getElementById("totalPresent").textContent =
        presentCount;

    document.getElementById("totalAbsent").textContent =
        absentCount;
}


// ==========================================
// 8. INITIAL DISPLAY
// ==========================================

loadTeachers();
displayAttendance();
displayExaminations();
displayStudentMarks();
loadFeeRecords();

updateAttendanceSummary();
updateFeeSummary();
displayActivities();