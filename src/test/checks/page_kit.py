"""Paths the page tests and their setups share."""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
SCRIPTS = f"{ROOT}/src/test/checks/scripts"
