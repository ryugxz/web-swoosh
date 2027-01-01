import {useRef,useState,useEffect} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {useAuth} from '../../hooks/useAuth';
import {ROUTES} from '../../constants';
import logo from '../../assets/images/logo-swoosh.png';
import Arrow from '../ArrowUpRight';
import '../../styles/club.css';
import '../../styles/home-media.css';

const groups={
  Matches:[['Fixtures & Results','/matches'],['Statistics','/statistics'],['Competitions','/#league-section']],
  Squad:[['Current squad','/squad'],['Former Players','/squad/former']],
  Club:[['Club Kit','/#kit-section'],['Honours','/#honours-section'],['Trophy Room','/honours'],['Connect','/#connect-section']]
};
function Brand(){
  return <Link className="fc-brand" to="/" aria-label="Home"><span><img alt="" src={logo}/></span><strong>SWOOSH<small>Football Club</small></strong></Link>;
}
export default function Navbar(){
  const {loading,isAdmin,logout}=useAuth();
  const {pathname,hash}=useLocation();
  const account=!loading&&<>
    <Link to={isAdmin?ROUTES.ADMIN:ROUTES.LOGIN}>{isAdmin?'Dashboard':'Admin login'}</Link>
    {isAdmin&&<button onClick={()=>{close();logout();}}>Logout</button>}
  </>;
  const [mobile,toggle]=useState(false),[group,select]=useState('');
  const bar=useRef(null);
  function close(){select('');toggle(false);}
  useEffect(()=>{
    const outside=e=>{if(!bar.current.contains(e.target))close();};
    const dock=bar.current;
    const update=()=>dock.classList.toggle('pinned',window.scrollY>0&&dock.getBoundingClientRect().top<=0);
    update();
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',update);
    document.addEventListener('pointerdown',outside);
    return ()=>{
      window.removeEventListener('scroll',update);
      window.removeEventListener('resize',update);
      document.removeEventListener('pointerdown',outside);
    };
  },[]);
  return <>
    <div className="mast"><Brand/><Link to="/#connect-section">Connect</Link>{account}</div>
    <div ref={bar} className="dock" onKeyDown={e=>{if(e.key==='Escape')close();}} onClick={e=>{if(e.target.closest('a'))close();}}>
      <Brand/><button aria-expanded={mobile} className="mobileMenu" onClick={()=>toggle(!mobile)}>Menu {mobile?'−':'+'}</button>
      <nav data-open={mobile}>
        <div className="mobileMenu"><Link to="/">Home</Link></div>
        <Link to="/news">News</Link><Link to="/tv">SWOOSH TV</Link>
        {Object.entries(groups).map(([name,links])=><div key={name}>
          <button aria-expanded={group===name} onClick={()=>select(group===name?'':name)}>{name}</button>
          {group===name&&<div className="drop">{links.map(([title,url])=><Link key={title} aria-current={pathname+hash===url?'page':undefined} to={url}>{title}</Link>)}</div>}
        </div>)}
        <div className="mobileMenu">{account}</div>
      </nav>
      <Link className="fc-textlink" to="/#kit-section">Club Kit <Arrow/></Link>
    </div>
  </>;
}
