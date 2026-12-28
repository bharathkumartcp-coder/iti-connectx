CREATE DATABASE IF NOT EXISTS iti_connectx;
USE iti_connectx;
CREATE TABLE itis (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('iti_admin','district_officer','super_admin') NOT NULL,
  iti_id INT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  FOREIGN KEY (iti_id) REFERENCES itis(id)
);
CREATE TABLE beneficiaries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  iti_id INT NOT NULL,
  admission_no VARCHAR(30) NOT NULL,
  gender ENUM('Male','Female','Other') NOT NULL,
  category ENUM('SC','ST') NOT NULL,
  course VARCHAR(60) NOT NULL,
  academic_year VARCHAR(9) NOT NULL,
  status ENUM('Active','Completed','Discontinued') NOT NULL,
  UNIQUE (iti_id, admission_no),
  FOREIGN KEY (iti_id) REFERENCES itis(id)
);
