import { memo } from 'react';
import { NavLink } from 'react-router';
import cls from './SidebarItem.module.scss';
import { SidebarItemType } from '../../model/items';

interface SidebarItemProps {
    item: SidebarItemType;
}

export const SidebarItem = memo(({ item }: SidebarItemProps) => (
  <NavLink
    to={item.path}
    end={item.path === '/'}
    className={({ isActive }) => (isActive ? cls.active : cls.inactive)}
  >
    <item.Icon className={cls.icon} aria-hidden="true" focusable="false" />
    <span>
      {item.text}
    </span>
  </NavLink>
));
