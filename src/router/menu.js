export const getBreadMap = (routeConfig) => {
  let allSub = [];
  routeConfig.forEach(item => {
    if (item.routes) {
      allSub = allSub.concat([...item.routes]);
    }
  });
  const breadMap = {};
  const recusive = (menu, parents) => {
    menu
      .filter(i => i.path || i.routes)
      .forEach((route) => {
        const { routes, path } = route;
        breadMap[path] = parents.concat(route);
        if (routes) recusive(routes, breadMap[path]);
      });
  };
  recusive(routeConfig, []);
  // eslint-disable-next-line no-restricted-syntax, guard-for-in
  for (const key in breadMap) {
    const arr = [...breadMap[key]];
    for (let i = 0; i < breadMap[key].length; i++) {
      if (breadMap[key][i].parent) {
        const parent = breadMap[key][breadMap[key].length - 1].parent;
        const menu = allSub.filter(m => m.path === parent)[0];
        arr.splice(1, 0, menu);
      }
    }
    breadMap[key] = arr;
  }
  return breadMap;
};

// 通过现有的权限路由，产出menu菜单
export const getControlMenuData = (authRoutes) => {
  function removeDisable(menuData) {
    return menuData.reduce((pre, cur) => {
      const {
        // menu 需要排除的属性 hideChildrenInMenu, hideInMenu, exact, component
        path, routes, hideChildrenInMenu, hideInMenu, redirect,
        ...ext
      } = cur;
      // // 过滤禁用路由，或者隐藏路由
      // if (path && !paths.includes(path)) return pre;
      if (hideInMenu || !path || redirect) return pre;

      if (hideChildrenInMenu || !routes) {
        return pre.concat({ path, ...ext });
      }

      return pre.concat({ path, routes: removeDisable(routes), ...ext });
    }, []);
  }
  return removeDisable(authRoutes);
};
