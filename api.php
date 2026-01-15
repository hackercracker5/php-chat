<?php
// api.php - SINGLE FILE BACKEND

// 1. Connection Settings
$host = 'localhost';
$user = 'root';      // Default XAMPP user
$pass = '';          // Default XAMPP password (empty)
$db_name = 'chat_app_db';

header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json");
error_reporting(E_ALL & ~E_NOTICE); // Hide notices so they don't break JSON

// 2. Connect to Database
$conn = new mysqli($host, $user, $pass);
if ($conn->connect_error) {
    die(json_encode(["success" => false, "error" => "DB Connection Failed: " . $conn->connect_error]));
}

// 3. Setup Database Automatically
$conn->query("CREATE DATABASE IF NOT EXISTS $db_name");
$conn->select_db($db_name);

$conn->query("CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE,
    password VARCHAR(255),
    token VARCHAR(64)
)");

$conn->query("CREATE TABLE IF NOT EXISTS messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_id INT,
    receiver_id INT,
    text TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)");

// 4. Handle Requests
$action = isset($_GET['action']) ? $_GET['action'] : '';
$data = json_decode(file_get_contents('php://input'), true);

if ($action === 'check') {
    echo json_encode(["status" => "ok"]);
}
elseif ($action === 'register') {
    $u = $conn->real_escape_string($data['username']);
    $p = password_hash($data['password'], PASSWORD_DEFAULT);
    if ($conn->query("INSERT INTO users (username, password) VALUES ('$u', '$p')")) {
        echo json_encode(["success" => true]);
    } else {
        echo json_encode(["success" => false, "error" => "Username taken"]);
    }
}
elseif ($action === 'login') {
    $u = $conn->real_escape_string($data['username']);
    $res = $conn->query("SELECT * FROM users WHERE username='$u'");
    if ($res->num_rows > 0) {
        $row = $res->fetch_assoc();
        if (password_verify($data['password'], $row['password'])) {
            $token = bin2hex(random_bytes(16));
            $conn->query("UPDATE users SET token='$token' WHERE id=" . $row['id']);
            unset($row['password']);
            echo json_encode(["success" => true, "user" => $row, "token" => $token]);
        } else {
            echo json_encode(["success" => false, "error" => "Wrong password"]);
        }
    } else {
        echo json_encode(["success" => false, "error" => "User not found"]);
    }
}
elseif ($action === 'users') {
    $res = $conn->query("SELECT id, username FROM users");
    $out = [];
    while ($r = $res->fetch_assoc()) $out[] = $r;
    echo json_encode($out);
}
elseif ($action === 'messages') {
    $uid = (int)$data['user_id'];
    $oid = (int)$data['other_id'];
    // Only get messages between these two people
    $sql = "SELECT * FROM messages WHERE 
            (sender_id=$uid AND receiver_id=$oid) OR 
            (sender_id=$oid AND receiver_id=$uid) 
            ORDER BY id ASC";
    $res = $conn->query($sql);
    $out = [];
    while ($r = $res->fetch_assoc()) $out[] = $r;
    echo json_encode($out);
}
elseif ($action === 'send') {
    $s = (int)$data['sender_id'];
    $r = (int)$data['receiver_id'];
    $t = $conn->real_escape_string($data['text']);
    $conn->query("INSERT INTO messages (sender_id, receiver_id, text) VALUES ($s, $r, '$t')");
    echo json_encode(["success" => true]);
}
else {
    echo json_encode(["error" => "Invalid action"]);
}
?>
