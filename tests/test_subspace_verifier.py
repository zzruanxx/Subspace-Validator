"""
Testes de funcionalidade para SubspaceVerifier, create_constraint_function
e generate_random_example.
"""

import sys
import os
import pytest
import numpy as np

# Ensure the backend package is importable when tests run from the project root
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

from subspace_verifier import (
    SubspaceVerifier,
    create_constraint_function,
    generate_random_example,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def make_verifier(dim: int) -> SubspaceVerifier:
    return SubspaceVerifier(dim)


def vecs(*rows):
    """Shortcut: convert tuples to numpy arrays."""
    return [np.array(r, dtype=float) for r in rows]


# ===========================================================================
# parse_vector
# ===========================================================================

class TestParseVector:
    def test_parse_comma_separated(self):
        v = SubspaceVerifier(2).parse_vector("1,2")
        np.testing.assert_array_equal(v, [1.0, 2.0])

    def test_parse_with_brackets(self):
        v = SubspaceVerifier(3).parse_vector("[1, 2, 3]")
        np.testing.assert_array_equal(v, [1.0, 2.0, 3.0])

    def test_parse_with_spaces(self):
        v = SubspaceVerifier(2).parse_vector(" 3 , 4 ")
        np.testing.assert_array_equal(v, [3.0, 4.0])

    def test_parse_negative_values(self):
        v = SubspaceVerifier(3).parse_vector("-1, 0, 2")
        np.testing.assert_array_equal(v, [-1.0, 0.0, 2.0])

    def test_parse_float_values(self):
        v = SubspaceVerifier(2).parse_vector("0.5, -1.5")
        np.testing.assert_array_almost_equal(v, [0.5, -1.5])


# ===========================================================================
# check_zero_vector
# ===========================================================================

class TestCheckZeroVector:
    def test_contains_zero_vector(self):
        verifier = make_verifier(2)
        result, msg = verifier.check_zero_vector(vecs((0, 0), (1, 2)))
        assert result is True
        assert "✓" in msg

    def test_missing_zero_vector(self):
        verifier = make_verifier(2)
        result, msg = verifier.check_zero_vector(vecs((1, 0), (0, 1)))
        assert result is False
        assert "NÃO" in msg

    def test_zero_vector_3d(self):
        verifier = make_verifier(3)
        result, _ = verifier.check_zero_vector(vecs((0, 0, 0), (1, -1, 0)))
        assert result is True

    def test_step_recorded(self):
        verifier = make_verifier(2)
        verifier.check_zero_vector(vecs((0, 0)))
        assert len(verifier.steps) == 1
        assert verifier.steps[0]['property'] == 'Vetor Zero'


# ===========================================================================
# check_closure_addition
# ===========================================================================

class TestCheckClosureAddition:
    def test_closed_with_constraint(self):
        # x + y = 0  →  closed under addition
        verifier = make_verifier(2)
        constraint = create_constraint_function("x + y = 0", 2)
        result, _ = verifier.check_closure_addition(
            vecs((1, -1), (2, -2), (0, 0)), constraint
        )
        assert result is True

    def test_not_closed_without_constraint(self):
        # Only contains (1,0) and (0,1); their sum (1,1) is absent
        verifier = make_verifier(2)
        result, msg = verifier.check_closure_addition(vecs((1, 0), (0, 1)))
        assert result is False
        assert "NÃO" in msg

    def test_too_few_vectors_returns_none(self):
        verifier = make_verifier(2)
        result, msg = verifier.check_closure_addition(vecs((1, 2)))
        assert result is None
        assert "⚠" in msg

    def test_step_recorded(self):
        verifier = make_verifier(2)
        verifier.check_closure_addition(vecs((0, 0), (1, 0), (0, 1)))
        assert any(s['property'] == 'Fechamento sob Adição' for s in verifier.steps)

    def test_details_present_when_multiple_vectors(self):
        verifier = make_verifier(2)
        constraint = create_constraint_function("y = 0", 2)
        verifier.check_closure_addition(vecs((0, 0), (1, 0), (2, 0)), constraint)
        step = next(s for s in verifier.steps if s['property'] == 'Fechamento sob Adição')
        assert 'details' in step


# ===========================================================================
# check_closure_scalar
# ===========================================================================

class TestCheckClosureScalar:
    def test_closed_with_constraint(self):
        # y = 2*x  →  closed under scalar multiplication
        verifier = make_verifier(2)
        constraint = create_constraint_function("y = 2*x", 2)
        result, _ = verifier.check_closure_scalar(vecs((1, 2), (2, 4), (0, 0)), constraint)
        assert result is True

    def test_not_closed_without_constraint(self):
        # Explicit set {(1,1)} — 2*(1,1)=(2,2) not in set
        verifier = make_verifier(2)
        result, msg = verifier.check_closure_scalar(vecs((1, 1)))
        assert result is False
        assert "NÃO" in msg

    def test_empty_set_returns_none(self):
        verifier = make_verifier(2)
        result, msg = verifier.check_closure_scalar([])
        assert result is None
        assert "⚠" in msg

    def test_step_recorded(self):
        verifier = make_verifier(2)
        constraint = create_constraint_function("y = 0", 2)
        verifier.check_closure_scalar(vecs((0, 0), (1, 0)), constraint)
        assert any(
            s['property'] == 'Fechamento sob Multiplicação Escalar'
            for s in verifier.steps
        )


# ===========================================================================
# verify_subspace
# ===========================================================================

class TestVerifySubspace:
    def test_valid_subspace_line_through_origin(self):
        # y = 2*x  →  subspace
        verifier = make_verifier(2)
        constraint = create_constraint_function("y = 2*x", 2)
        vectors = vecs((0, 0), (1, 2), (2, 4), (-1, -2))
        result = verifier.verify_subspace(vectors, constraint)

        assert result['is_subspace'] is True
        assert result['dimension'] == 2
        assert result['num_vectors'] == 4
        assert len(result['steps']) == 3
        assert "✓" in result['summary']

    def test_not_subspace_missing_zero(self):
        # y = x + 1  →  not a subspace (no zero vector)
        verifier = make_verifier(2)
        constraint = create_constraint_function("y = x + 1", 2)
        vectors = vecs((0, 1), (1, 2), (2, 3))
        result = verifier.verify_subspace(vectors, constraint)

        assert result['is_subspace'] is False
        assert "NÃO" in result['summary']

    def test_valid_subspace_plane_through_origin_3d(self):
        # x + y + z = 0  →  subspace
        verifier = make_verifier(3)
        constraint = create_constraint_function("x + y + z = 0", 3)
        vectors = vecs((1, -1, 0), (1, 0, -1), (0, 1, -1), (0, 0, 0))
        result = verifier.verify_subspace(vectors, constraint)

        assert result['is_subspace'] is True

    def test_not_subspace_plane_not_through_origin_3d(self):
        # x + y + z = 1  →  not a subspace
        verifier = make_verifier(3)
        constraint = create_constraint_function("x + y + z = 1", 3)
        vectors = vecs((1, 0, 0), (0, 1, 0), (0, 0, 1))
        result = verifier.verify_subspace(vectors, constraint)

        assert result['is_subspace'] is False

    def test_steps_reset_between_calls(self):
        verifier = make_verifier(2)
        constraint = create_constraint_function("y = 0", 2)
        vectors = vecs((0, 0), (1, 0))
        verifier.verify_subspace(vectors, constraint)
        assert len(verifier.steps) == 3
        # Second call — steps should be fresh
        verifier.verify_subspace(vectors, constraint)
        assert len(verifier.steps) == 3

    def test_no_constraint_function(self):
        verifier = make_verifier(2)
        # Explicit closed set: span of (1,0) with a few representatives
        vectors = vecs((0, 0), (1, 0), (2, 0), (-1, 0))
        result = verifier.verify_subspace(vectors)
        assert isinstance(result['is_subspace'], bool)

    def test_result_contains_expected_keys(self):
        verifier = make_verifier(2)
        result = verifier.verify_subspace(vecs((0, 0), (1, 1)))
        for key in ('is_subspace', 'dimension', 'num_vectors', 'steps', 'summary'):
            assert key in result


# ===========================================================================
# create_constraint_function
# ===========================================================================

class TestCreateConstraintFunction:
    def test_returns_none_for_empty_string(self):
        assert create_constraint_function("", 2) is None

    def test_returns_none_for_whitespace(self):
        assert create_constraint_function("   ", 2) is None

    def test_equality_constraint_satisfied(self):
        fn = create_constraint_function("x + y = 0", 2)
        assert fn(np.array([1.0, -1.0])) == True  # noqa: E712 — numpy bool

    def test_equality_constraint_not_satisfied(self):
        fn = create_constraint_function("x + y = 0", 2)
        assert fn(np.array([1.0, 1.0])) == False  # noqa: E712

    def test_implicit_zero_constraint(self):
        # "x + y" without "= ..." should be treated as == 0
        fn = create_constraint_function("x + y", 2)
        assert fn(np.array([1.0, -1.0])) == True  # noqa: E712
        assert fn(np.array([1.0, 1.0])) == False  # noqa: E712

    def test_3d_constraint(self):
        fn = create_constraint_function("x + y + z = 0", 3)
        assert fn(np.array([1.0, -1.0, 0.0])) == True  # noqa: E712
        assert fn(np.array([1.0, 1.0, 1.0])) == False  # noqa: E712

    def test_returns_none_for_high_dimension(self):
        # Dimension > 4 should return None (not supported)
        result = create_constraint_function("x + y = 0", 5)
        assert result is None

    def test_zero_vector_always_satisfies_homogeneous_constraint(self):
        fn = create_constraint_function("x + y = 0", 2)
        assert fn(np.zeros(2)) == True  # noqa: E712

    def test_scalar_multiplication_preserved(self):
        fn = create_constraint_function("y = 2*x", 2)
        v = np.array([3.0, 6.0])
        assert fn(v) == True  # noqa: E712
        assert fn(2 * v) == True  # noqa: E712


# ===========================================================================
# generate_random_example
# ===========================================================================

class TestGenerateRandomExample:
    def test_returns_dict_with_expected_keys(self):
        example = generate_random_example(2)
        for key in ('name', 'dimension', 'constraint', 'vectors'):
            assert key in example

    def test_dimension_2_returns_2d_example(self):
        example = generate_random_example(2)
        assert example['dimension'] == 2

    def test_dimension_3_returns_3d_example(self):
        example = generate_random_example(3)
        assert example['dimension'] == 3

    def test_vectors_are_lists(self):
        example = generate_random_example(2)
        assert isinstance(example['vectors'], list)
        assert all(isinstance(v, list) for v in example['vectors'])

    def test_vector_components_match_dimension(self):
        for dim in (2, 3):
            example = generate_random_example(dim)
            for v in example['vectors']:
                assert len(v) == dim

    def test_name_is_string(self):
        example = generate_random_example(2)
        assert isinstance(example['name'], str)
        assert len(example['name']) > 0
