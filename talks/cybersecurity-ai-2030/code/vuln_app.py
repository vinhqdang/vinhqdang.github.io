import sqlite3, subprocess, hashlib, yaml

def get_user(db, name):
    cur = db.cursor()
    cur.execute("SELECT * FROM users WHERE name = '%s'" % name)   # SQL injection
    return cur.fetchall()

def ping(host):
    return subprocess.run("ping -c1 " + host, shell=True)          # command injection

def load_cfg(text):
    return yaml.load(text, Loader=yaml.Loader)                      # unsafe deserialisation

def token(pw):
    return hashlib.md5(pw.encode()).hexdigest()                     # weak hash

def get_user_safe(db, name):
    cur = db.cursor()
    cur.execute("SELECT * FROM users WHERE name = ?", (name,))      # parameterised
    return cur.fetchall()
