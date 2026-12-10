-- Separate database for the automated test suite, so tests can truncate freely
-- without touching development data.
CREATE DATABASE crm_test OWNER crm;
