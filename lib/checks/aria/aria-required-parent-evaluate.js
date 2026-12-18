import { getExplicitRole, getRole, requiredContext } from '../../commons/aria';
import {
  getRootNode,
  isFocusable,
  isNativelyFocusable
} from '../../commons/dom';
import { getGlobalAriaAttrs } from '../../commons/standards';
import { getNodeFromTree, escapeSelector } from '../../core/utils';

const PRESENTATIONAL_ROLES = ['presentation', 'none'];

/**
 * Get the required parent roles an element is missing
 * @param {VirtualNode} virtualNode
 * @param {String[]} ownGroupRoles
 * @param {String[]} [reqContext] - Defaults to the required context of the element's role
 * @param {Boolean} [includeElement] - Start at the element, rather than at its parent
 * @param {Function} [shouldSkip] - Return true to continue past an ancestor with a role that is not allowed
 * @return {String[]|null} `null` if no roles are missing
 */
function getMissingContext(
  virtualNode,
  ownGroupRoles,
  reqContext,
  includeElement,
  shouldSkip
) {
  const explicitRole = getExplicitRole(virtualNode);

  if (!reqContext) {
    reqContext = requiredContext(explicitRole);
  }

  if (!reqContext) {
    return null;
  }

  const allowsGroup = reqContext.includes('group');
  let vNode = includeElement ? virtualNode : virtualNode.parent;

  while (vNode) {
    const role = getRole(vNode, { noPresentational: true });

    // if parent node has no role or is presentational, or if role
    // allows group, we keep parsing the parent tree.
    // this means intermediate roles between a required parent and
    // child will fail the check
    if (!role) {
      vNode = vNode.parent;
    } else if (role === 'group' && allowsGroup) {
      // Allow the own role; i.e. tree > treeitem > group > treeitem
      if (ownGroupRoles.includes(explicitRole)) {
        reqContext.push(explicitRole);
      }
      reqContext = reqContext.filter(r => r !== 'group');
      vNode = vNode.parent;
    } else if (reqContext.includes(role)) {
      return null;
    } else if (shouldSkip?.(vNode)) {
      vNode = vNode.parent;
    } else {
      return reqContext;
    }
  }

  return reqContext;
}

/**
 * Get the ancestors that are the only reason the required parent is not found:
 * their presentational role is ignored because of a global ARIA attribute or tabindex
 * @param {VirtualNode} virtualNode
 * @param {String[]} ownGroupRoles
 * @return {Object[]} List of `{ vNode, attrs }`, empty if there is another reason
 */
function getPresentationalConflicts(virtualNode, ownGroupRoles) {
  const conflicts = [];
  const missingContext = getMissingContext(
    virtualNode,
    ownGroupRoles,
    null,
    false,
    vNode => {
      const attrs = getConflictAttrs(vNode);
      if (attrs.length) {
        conflicts.push({ vNode, attrs });
      }
      return attrs.length > 0;
    }
  );

  return missingContext ? [] : conflicts;
}

/**
 * Get the attributes that stop the presentational role of an element from being
 * applied. A natively focusable element has none, since removing the attributes
 * would not make its role apply
 * @param {VirtualNode} vNode
 * @return {String[]}
 */
function getConflictAttrs(vNode) {
  if (
    !PRESENTATIONAL_ROLES.includes(getExplicitRole(vNode)) ||
    isNativelyFocusable(vNode)
  ) {
    return [];
  }

  const attrs = getGlobalAriaAttrs().filter(attr => vNode.hasAttr(attr));
  return isFocusable(vNode) ? [...attrs, 'tabindex'] : attrs;
}

function getAriaOwners(element) {
  const owners = [];
  let o = null;

  while (element) {
    if (element.getAttribute('id')) {
      const id = escapeSelector(element.getAttribute('id'));
      const doc = getRootNode(element);
      o = doc.querySelector(`[aria-owns~=${id}]`);
      if (o) {
        owners.push(o);
      }
    }
    element = element.parentElement;
  }

  return owners.length ? owners : null;
}

/**
 * Check if the element has a parent with a required role.
 *
 * Required parent roles are taken from the `ariaRoles` standards object from the roles `requiredContext` property.
 *
 * ##### Data:
 * <table class="props">
 *   <thead>
 *     <tr>
 *       <th>Type</th>
 *       <th>Description</th>
 *     </tr>
 *   </thead>
 *   <tbody>
 *     <tr>
 *       <td><code>String[]</code></td>
 *       <td>List of all missing required parent roles</td>
 *     </tr>
 *     <tr>
 *       <td><code>Object</code></td>
 *       <td>When presentational ancestors that cannot be ignored are the only problem: a `messageKey`, and as `values` the attributes that cause it</td>
 *     </tr>
 *   </tbody>
 * </table>
 *
 * @memberof checks
 * @return {Boolean} True if the element has a parent with a required role. False otherwise.
 */
function ariaRequiredParentEvaluate(node, options, virtualNode) {
  const ownGroupRoles =
    options && Array.isArray(options.ownGroupRoles)
      ? options.ownGroupRoles
      : [];
  let missingParents = getMissingContext(virtualNode, ownGroupRoles);

  if (!missingParents) {
    return true;
  }
  const owners = getAriaOwners(node);
  if (owners) {
    for (let i = 0, l = owners.length; i < l; i++) {
      missingParents = getMissingContext(
        getNodeFromTree(owners[i]),
        ownGroupRoles,
        missingParents,
        true
      );
      if (!missingParents) {
        return true;
      }
    }
  }

  const conflicts = getPresentationalConflicts(virtualNode, ownGroupRoles);
  if (conflicts.length) {
    const attrs = new Set(conflicts.flatMap(conflict => conflict.attrs));
    this.relatedNodes(conflicts.map(({ vNode }) => vNode));
    this.data({
      messageKey: 'presentationalConflict',
      values: [...attrs].map(attr => `[${attr}]`).join(', ')
    });
    return false;
  }

  this.data(missingParents);
  return false;
}

export default ariaRequiredParentEvaluate;
