import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {ServiceStatus} from '../features/clients/models';

type Tone = 'info' | 'warning' | 'success' | 'neutral';

/** Label + tone per status. Status is never shown by color alone: always a label. */
const STATUS: Record<ServiceStatus, {label: string; tone: Tone}> = {
  NO_ACTION: {label: 'Not started', tone: 'neutral'},
  LINK_SENT: {label: 'Link sent', tone: 'info'},
  NEEDS_REVIEW: {label: 'Needs review', tone: 'warning'},
  VERIFIED: {label: 'Verified', tone: 'success'},
  LINK_EXPIRED: {label: 'Link expired', tone: 'neutral'},
};

@Component({
  selector: 'app-status-badge',
  imports: [],
  templateUrl: './status-badge.component.html',
  styleUrl: './status-badge.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadgeComponent {
  readonly status = input.required<ServiceStatus>();

  readonly label = computed(() => STATUS[this.status()].label);
  readonly tone = computed(() => STATUS[this.status()].tone);
}
