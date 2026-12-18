describe('aria-required-parent', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');
  const checkContext = axe.testUtils.MockCheckContext();
  const checkSetup = axe.testUtils.checkSetup;

  afterEach(() => {
    fixture.innerHTML = '';
    checkContext.reset();
    axe._tree = undefined;
  });

  it('should detect missing required parent', () => {
    const params = checkSetup(
      '<div><p role="listitem" id="target">Nothing here.</p></div>'
    );
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
    assert.deepEqual(checkContext._data, ['list']);
  });

  it('should detect missing required parent across shadow boundary', () => {
    fixture.innerHTML = '<div id="target"></div>';

    const shadowRoot = document
      .querySelector('#target')
      .attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = '<p role="listitem" id="target">Nothing here.</p>';

    axe.testUtils.flatTreeSetup(fixture);
    const shadowContent = shadowRoot.querySelector('#target');
    const virtualTarget = axe.utils.getNodeFromTree(shadowContent);

    const params = [shadowContent, undefined, virtualTarget];
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
    assert.deepEqual(checkContext._data, ['list']);
  });

  it('should pass when required parent is present in an ancestral aria-owns context', () => {
    const snippet = html`
      <div role="list"><div aria-owns="parent"></div></div>
      <div id="parent"><p role="listitem" id="target">Nothing here.</p></div>
    `;
    const params = checkSetup(snippet);
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should fail when wrong role is present in an aria-owns context', () => {
    const params = checkSetup(html`
      <div role="menu"><div aria-owns="target"></div></div>
      <div><p role="listitem" id="target">Nothing here.</p></div>
    `);
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
    assert.deepEqual(checkContext._data, ['list']);
  });

  it('should pass when required parent is present in an aria-owns context', () => {
    const params = checkSetup(
      '<div role="list" aria-owns="target"></div><div><p role="listitem" id="target">Nothing here.</p></div>'
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should pass when at least one required parent of multiple is present', () => {
    const params = checkSetup(
      '<div role="grid"><p role="row" id="target">Nothing here.</p></div>'
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should pass when required parent is present', () => {
    const params = checkSetup(
      '<div role="list"><p role="listitem" id="target">Nothing here.</p></div>'
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should fail when there is an intermediate role between the child and parent', () => {
    const params = checkSetup(
      '<div role="list"><div role="tabpanel"><p role="listitem" id="target">Nothing here.</p></div></div>'
    );
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should pass when intermediate node is role=presentation', () => {
    const params = checkSetup(
      '<div role="list"><div role="presentation"><p role="listitem" id="target">Nothing here.</p></div></div>'
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should pass when intermediate node is role=group and required parent is present', () => {
    const params = checkSetup(
      '<ul role="menu"><li role="group"><button role="menuitem" id="target">Nothing here.</button></li></ul>'
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should fail when intermediate node is role=group but required parent is missing', () => {
    const params = checkSetup(
      '<ul role="none"><li role="group"><button role="menuitem" id="target">Nothing here.</button></li></ul>'
    );
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
    assert.deepEqual(checkContext._data, ['menu', 'menubar']);
  });

  it('should fail when intermediate node is role=group but this not an allowed context', () => {
    const params = checkSetup(
      '<div role="menu"><div role="group"><p role="listitem" id="target">Nothing here.</p></div></div>'
    );
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  describe('group with ownGroupRoles', () => {
    it('should pass when the role and grand parent role is in ownGroupRoles', () => {
      const params = checkSetup(
        html`
          <div role="tree">
            <div role="treeitem">
              <div role="group">
                <div role="treeitem" id="target"></div>
              </div>
            </div>
          </div>
        `,
        {
          ownGroupRoles: ['treeitem']
        }
      );

      assert.isTrue(
        axe.testUtils
          .getCheckEvaluate('aria-required-parent')
          .apply(checkContext, params)
      );
    });

    it('should fail when the role and grand parent role is in ownGroupRoles', () => {
      const params = checkSetup(
        html`
          <div role="menu">
            <div role="menuitem">
              <div role="group">
                <div role="menuitem" id="target"></div>
              </div>
            </div>
          </div>
        `,
        {
          ownGroupRoles: ['listitem']
        }
      );

      assert.isFalse(
        axe.testUtils
          .getCheckEvaluate('aria-required-parent')
          .apply(checkContext, params)
      );
    });

    it('should fail when the role is not in a group', () => {
      const params = checkSetup(
        html`
          <div role="list">
            <div role="listitem">
              <div role="none">
                <div role="listitem" id="target"></div>
              </div>
            </div>
          </div>
        `,
        {
          ownGroupRoles: ['listitem']
        }
      );

      assert.isFalse(
        axe.testUtils
          .getCheckEvaluate('aria-required-parent')
          .apply(checkContext, params)
      );
    });
  });

  it('should pass when intermediate node is role=none', () => {
    const params = checkSetup(
      '<div role="list"><div role="none"><p role="listitem" id="target">Nothing here.</p></div></div>'
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should pass when intermediate node is not owned by parent', () => {
    const params = checkSetup(
      '<div role="list" aria-owns="target"><div role="navigation"><p role="listitem" id="target">Nothing here.</p></div></div>'
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should pass for multiple group and presentational roles', () => {
    const params = checkSetup(
      '<div role="tree"><div role="none"><div role="group"><div role="none"><div role="group"><div role="treeitem" id="target">Nothing here.</div></div></div></div></div></div>'
    );
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should pass when required parent is present across shadow boundary', () => {
    fixture.innerHTML = '<div role="list" id="parent"></div>';

    const shadowRoot = document
      .querySelector('#parent')
      .attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = '<p role="listitem" id="target">Nothing here.</p>';

    axe.testUtils.flatTreeSetup(fixture);
    const shadowContent = shadowRoot.querySelector('#target');
    const virtualTarget = axe.utils.getNodeFromTree(shadowContent);

    const params = [shadowContent, undefined, virtualTarget];
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  it('should fail when aria-owns context crosses shadow boundary', () => {
    fixture.innerHTML =
      '<div id="parent"><div role="list" aria-owns="target"></div></div>';

    const shadowRoot = document
      .querySelector('#parent')
      .attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = '<p role="listitem" id="target">Nothing here.</p>';

    axe.testUtils.flatTreeSetup(fixture);
    const shadowContent = shadowRoot.querySelector('#target');
    const virtualTarget = axe.utils.getNodeFromTree(shadowContent);

    const params = [shadowContent, undefined, virtualTarget];
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('aria-required-parent')
        .apply(checkContext, params)
    );
  });

  describe('presentational role conflict', () => {
    const requiredParentCheck = axe.testUtils.getCheckEvaluate(
      'aria-required-parent'
    );

    it('should explain why a presentational parent with tabindex is not ignored', () => {
      const params = checkSetup(html`
        <ul role="menubar">
          <li role="none" tabindex="-1" id="conflict">
            <div role="menuitem" id="target">Hello world</div>
          </li>
        </ul>
      `);
      assert.isFalse(requiredParentCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        messageKey: 'presentationalConflict',
        values: '[tabindex]'
      });
      assert.deepEqual(checkContext._relatedNodes, [
        axe.utils.querySelectorAll(axe._tree, '#conflict')[0]
      ]);
    });

    it('should list every attribute of every conflicting ancestor once', () => {
      const params = checkSetup(html`
        <div role="menu">
          <ul role="presentation" aria-label="Items">
            <li role="none" aria-label="Item" tabindex="-1">
              <div role="menuitem" id="target">Hello world</div>
            </li>
          </ul>
        </div>
      `);
      assert.isFalse(requiredParentCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        messageKey: 'presentationalConflict',
        values: '[aria-label], [tabindex]'
      });
      assert.lengthOf(checkContext._relatedNodes, 2);
    });

    it('should report the missing role if there is no required parent past the conflict', () => {
      const params = checkSetup(html`
        <ul>
          <li role="none" tabindex="-1">
            <div role="menuitem" id="target">Hello world</div>
          </li>
        </ul>
      `);
      assert.isFalse(requiredParentCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, ['menu', 'menubar', 'group']);
      assert.isEmpty(checkContext._relatedNodes);
    });

    it('should report the missing role if another role is also in between', () => {
      const params = checkSetup(html`
        <div role="menubar">
          <ul>
            <li role="none" tabindex="-1">
              <div role="menuitem" id="target">Hello world</div>
            </li>
          </ul>
        </div>
      `);
      assert.isFalse(requiredParentCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, ['menu', 'menubar', 'group']);
    });

    it('should not blame an attribute if the presentational parent is natively focusable', () => {
      const params = checkSetup(html`
        <div role="list">
          <button role="none" tabindex="-1">
            <span role="listitem" id="target">Hello world</span>
          </button>
        </div>
      `);
      assert.isFalse(requiredParentCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, ['list']);
    });

    it('should not blame tabindex if it does not make the parent focusable', () => {
      const params = checkSetup(html`
        <div role="menu">
          <ul role="none" aria-label="Items" tabindex="foo">
            <li role="none">
              <div role="menuitem" id="target">Hello world</div>
            </li>
          </ul>
        </div>
      `);
      assert.isFalse(requiredParentCheck.apply(checkContext, params));
      assert.deepEqual(checkContext._data, {
        messageKey: 'presentationalConflict',
        values: '[aria-label]'
      });
    });
  });
});
