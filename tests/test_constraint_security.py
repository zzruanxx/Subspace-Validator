"""Testes de seguranca do parser de restricoes (sem eval)."""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from subspace_verifier import create_constraint_function


def test_valid_constraints_still_work():
    assert create_constraint_function("x + y = 0", 2)([1, -1])
    assert not create_constraint_function("x + y = 0", 2)([1, 1])
    assert create_constraint_function("y = 2*x", 2)([2, 4])
    assert create_constraint_function("x + y", 2)([1, -1])  # = 0 implicito
    assert create_constraint_function("x + y + z = 0", 3)([1, 1, -2])


def test_empty_and_unsupported_dimension():
    assert create_constraint_function("", 2) is None
    assert create_constraint_function("x + y = 0", 5) is None


@pytest.mark.parametrize("payload", [
    "__import__('os').system('id') = 0",
    "x.__class__ = 0",
    "[x][0] = 0",
    "foo = 0",
    "x = y = 0",
    "x if y else 0 = 0",
])
def test_malicious_or_invalid_constraints_are_rejected(payload):
    with pytest.raises(ValueError):
        create_constraint_function(payload, 2)


def test_undefined_constraint_returns_false_not_exception():
    assert create_constraint_function("x/y = 0", 2)([1, 0]) is False
    assert create_constraint_function("x**100000000 = 0", 2)([2, 0]) is False
