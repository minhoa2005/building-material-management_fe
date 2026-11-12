import { Navigate, useParams } from 'react-router-dom';
export function ProductPackagingPage(){const {id=''}=useParams();return <Navigate replace to={'/lots?productId='+id}/>;}
export default ProductPackagingPage;
