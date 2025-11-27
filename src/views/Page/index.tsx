import React, { useEffect, useState } from 'react';
import Main from '../Main/index';
import Whole from '../Whole/index';

interface IPage {
  page: string;
};

export default function Index() {
  const [data, setData] = useState<IPage>({ page: '' });

  useEffect(() => {
    const params = localStorage.getItem('info') ? JSON.parse(localStorage.getItem('info') || '') : {};
    setData(params);
  }, []);

  return (
    <>
      {
        data.page === 'main' && <Main />
      }
      {
        data.page === 'whole' && <Whole />
      }
    </>
  );
}
