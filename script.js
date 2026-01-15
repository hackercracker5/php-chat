// Simple variables to store app state
var currentUser = null;
var currentToken = null;
var selectedUser = null;
var searchQuery = '';

// Check if we are logged in when page loads
var storedUser = localStorage.getItem('user');
var storedToken = localStorage.getItem('token');

if (storedUser && storedToken) {
    currentUser = JSON.parse(storedUser);
    currentToken = storedToken;
}

// 1. LOGIN PAGE LOGIC
if (document.getElementById('page-login')) {
    if (currentUser) window.location.href = 'chat.html';

    document.getElementById('loginForm').onsubmit = function(e) {
        e.preventDefault();
        var u = document.getElementById('username').value;
        var p = document.getElementById('password').value;

        api('login', {username: u, password: p}, function(data) {
            if (data.success) {
                localStorage.setItem('user', JSON.stringify(data.user));
                localStorage.setItem('token', data.token);
                window.location.href = 'chat.html';
            } else {
                alert("Login failed: " + data.error);
            }
        });
    };
}

if (document.getElementById('page-register')) {
    if (currentUser) window.location.href = 'chat.html';

    document.getElementById('registerForm').onsubmit = function(e) {
        e.preventDefault();
        var u = document.getElementById('username').value;
        var p = document.getElementById('password').value;

        api('register', {username: u, password: p}, function(data) {
            if (data.success) {
                alert("Registered! Please login.");
                window.location.href = 'login.html';
            } else {
                alert("Error: " + data.error);
            }
        });
    };
}

if (document.getElementById('page-chat')) {
    if (!currentUser) window.location.href = 'login.html';

    document.getElementById('myUsername').innerText = currentUser.username;

    document.getElementById('logoutBtn').onclick = function() {
        localStorage.clear();
        window.location.href = 'login.html';
    };

    document.getElementById('sendBtn').onclick = sendMessage;
    document.getElementById('searchBtn').onclick = searchMessages;
    document.getElementById('clearSearchBtn').onclick = clearSearch;
    document.getElementById('searchInput').onkeypress = function(e) {
        if (e.key === 'Enter') searchMessages();
    };
    
    document.getElementById('msgInput').onkeypress = function(e) {
        if (e.key === 'Enter') sendMessage();
    };
    loadUsers();
    setInterval(loadMessages, 2000);
}


function loadUsers() {
    api('users', null, function(users) {
        var html = '';
        for (var i = 0; i < users.length; i++) {
            var u = users[i];
            if (u.id != currentUser.id) {
                var bg = (selectedUser == u.id) ? 'active-user' : '';
                html += '<div class="user-link '+bg+'" onclick="selectUser('+u.id+', \''+u.username+'\')">' + u.username + '</div>';
            }
        }
        document.getElementById('userList').innerHTML = html;
    });
}

window.selectUser = function(id, name) {
    selectedUser = id;
    searchQuery = '';
    document.getElementById('searchInput').value = '';
    document.getElementById('chatHeader').innerText = "Chat with " + name;
    document.getElementById('inputArea').style.display = 'block';
    document.getElementById('searchArea').style.display = 'block';
    loadUsers();
    loadMessages();
};

function loadMessages() {
    if (!selectedUser) return;

    api('messages', {user_id: currentUser.id, other_id: selectedUser}, function(allMessages) {
        var html = '';
        for (var i = 0; i < allMessages.length; i++) {
            var m = allMessages[i];
            var isMeSender = (m.sender_id == currentUser.id && m.receiver_id == selectedUser);
            var isThemSender = (m.sender_id == selectedUser && m.receiver_id == currentUser.id);

            if (isMeSender || isThemSender) {
                if (searchQuery && m.text.toLowerCase().indexOf(searchQuery.toLowerCase()) === -1) {
                    continue;
                }
                
                var cssClass = isMeSender ? 'my-msg' : 'their-msg';
                var displayText = m.text;

                
                html += '<div class="message '+cssClass+'">' + displayText + '</div>';
            }
        }
        
        if (searchQuery && html === '') {
            html = '<div style="padding: 20px; text-align: center; color: #666;">No messages found matching "' + searchQuery + '"</div>';
        }
        
        document.getElementById('messages').innerHTML = html;
    });
}

function escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function searchMessages() {
    searchQuery = document.getElementById('searchInput').value.trim();
    loadMessages();
}

function clearSearch() {
    searchQuery = '';
    document.getElementById('searchInput').value = '';
    loadMessages();
}

function sendMessage() {
    var txt = document.getElementById('msgInput').value;
    if (txt == "") return;

    api('send', {
        sender_id: currentUser.id,
        receiver_id: selectedUser,
        text: txt
    }, function(res) {
        if (res.success) {
            document.getElementById('msgInput').value = "";
            loadMessages();
        } else {
            alert("Error sending");
        }
    });
}

function api(action, payload, callback) {
    var url = 'api.php?action=' + action;
    var opts = { method: payload ? 'POST' : 'GET' };
    if (payload) {
        opts.body = JSON.stringify(payload);
        opts.headers = { 'Content-Type': 'application/json' };
    }

    console.log("API Call:", action, payload);

    fetch(url, opts)
    .then(r => r.text())
    .then(text => {
        console.log("API Response:", text);
        if (text.trim().startsWith('<?php')) {
            alert("PHP is not running! You need to copy the PHP files to a server (like XAMPP).");
            return;
        }
        try {
            var json = JSON.parse(text);
            callback(json);
        } catch(e) {
            console.log("Server Error:", text);
            alert("Server error: " + text);
        }
    })
    .catch(function(err) {
        console.log("Fetch Error:", err);
        alert("Network error: " + err.message);
    });
}