import {redirect} from 'next/navigation';
type Props={params:Promise<{category:string}>};
export default async function CategoryPage({params}:Props){const {category}=await params;redirect('/boutique?category='+encodeURIComponent(category))}
