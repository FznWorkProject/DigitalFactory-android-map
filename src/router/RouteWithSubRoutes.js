import React from 'react';
import { Route, Switch, withRouter } from 'react-router-dom';
import Error from 'src/components/Error';

class RouteWithSubRoutes extends React.Component {
  render() {
    const { routes } = this.props;
    return (
      <Switch>
        {routes.map(route => {
          const { path, exact } = route;
          return (
            <Route
              key={path || 'error'}
              exact={!!exact}
              path={path}
              render={(props) => {
                const Comp = route.component || Error;
                return (
                  <Comp {...props} routes={route.routes} meta={route.meta} />
                );
              }}
            />
          );
        })}
      </Switch>
    );
  }
}
export default withRouter(RouteWithSubRoutes);